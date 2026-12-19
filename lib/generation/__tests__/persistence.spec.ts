import * as schema from "@/db/schema";

import {
  computeJobStatus,
  processSingleJobItem,
  saveGeneratedTopic,
  type GenerationDb,
} from "../persistence";
import type { GeminiClient } from "../types";
import { makeValidRawTopic } from "./fixtures";

interface MemoryDbState {
  nextId: number;
  topics: Array<Record<string, unknown>>;
  steps: Array<Record<string, unknown>>;
  questions: Array<Record<string, unknown>>;
  jobs: Array<Record<string, unknown>>;
  items: Array<Record<string, unknown>>;
  failQuestionInsertOnStepOrder?: number;
}

function createInMemoryGenerationDb(state: MemoryDbState): GenerationDb {
  const getTableRows = (table: unknown): Array<Record<string, unknown>> => {
    if (table === schema.topics) return state.topics;
    if (table === schema.steps) return state.steps;
    if (table === schema.questions) return state.questions;
    if (table === schema.generationJobs) return state.jobs;
    if (table === schema.generationJobItems) return state.items;
    throw new Error("Unsupported table in mock DB");
  };

  const makeSelectChain = (table: unknown, filterId: unknown = null) => {
    const chain = {
      from(t: unknown) {
        return makeSelectChain(t, filterId);
      },
      where(condition: unknown) {
        const nextId =
          table === schema.generationJobItems ? null : extractEqValue(condition);
        return makeSelectChain(table, nextId);
      },
      orderBy() {
        return chain;
      },
      limit(n: number) {
        const rows = [...getTableRows(table)];
        if (table === schema.topics) {
          rows.sort((a, b) => Number(b.order) - Number(a.order));
        }
        return Promise.resolve(rows.slice(0, n));
      },
      then(resolve: (value: Array<Record<string, unknown>>) => unknown) {
        const rows = [...getTableRows(table)].filter(
          (row) => filterId === null || row.id === filterId
        );
        return Promise.resolve(rows).then(resolve);
      },
    };
    return chain;
  };

  return {
    select() {
      return makeSelectChain(null) as never;
    },
    insert(table: unknown) {
      return {
        values(rawValues: Record<string, unknown> | Array<Record<string, unknown>>) {
          const rows = Array.isArray(rawValues) ? rawValues : [rawValues];
          const target = getTableRows(table);

          if (
            table === schema.questions &&
            state.failQuestionInsertOnStepOrder !== undefined
          ) {
            const matchingStep = state.steps.find(
              (s) => s.id === rows[0].stepId
            );
            if (matchingStep?.order === state.failQuestionInsertOnStepOrder) {
              const err = new Error("Simulated question insert failure");
              return {
                returning: () => Promise.reject(err),
                then: (_res: unknown, rej: (e: unknown) => unknown) =>
                  Promise.reject(err).then(_res as never, rej),
              };
            }
          }

          const inserted = rows.map((row) => {
            const rec = { id: state.nextId++, ...row };
            target.push(rec);
            return rec;
          });

          return {
            returning: () => Promise.resolve(inserted),
            then: (res: (v: unknown) => unknown) =>
              Promise.resolve(inserted).then(res),
          };
        },
      } as never;
    },
    update(table: unknown) {
      return {
        set(patch: Record<string, unknown>) {
          return {
            where(condition: unknown) {
              const target = getTableRows(table);
              const conditionId = extractEqValue(condition);
              for (const row of target) {
                if (conditionId === null || row.id === conditionId) {
                  Object.assign(row, patch);
                }
              }
              return Promise.resolve(target);
            },
          };
        },
      } as never;
    },
    delete(table: unknown) {
      return {
        where(condition: unknown) {
          if (table === schema.topics) {
            const topicId = extractEqValue(condition);
            const removedStepIds = new Set(
              state.steps
                .filter((s) => s.topicId === topicId)
                .map((s) => s.id)
            );
            state.topics = state.topics.filter((t) => t.id !== topicId);
            state.steps = state.steps.filter((s) => s.topicId !== topicId);
            state.questions = state.questions.filter(
              (q) => !removedStepIds.has(q.stepId)
            );
          }
          return Promise.resolve();
        },
      } as never;
    },
    query: {} as never,
  } as unknown as GenerationDb;
}

// Extracts the bound parameter value from Drizzle eq(column, value) expression for simple ID matching.
function extractEqValue(condition: unknown): unknown {
  if (!condition || typeof condition !== "object") return null;
  const queryChunks = (condition as { queryChunks?: unknown[] }).queryChunks;
  if (!Array.isArray(queryChunks)) return null;
  for (const chunk of queryChunks) {
    if (
      chunk &&
      typeof chunk === "object" &&
      "value" in chunk &&
      "encoder" in chunk
    ) {
      return (chunk as { value: unknown }).value;
    }
  }
  return null;
}

describe("generation persistence", () => {
  it("computes job status accurately", () => {
    expect(computeJobStatus(["pending", "pending"])).toBe("pending");
    expect(computeJobStatus(["done", "pending"])).toBe("running");
    expect(computeJobStatus(["running", "done"])).toBe("running");
    expect(computeJobStatus(["done", "done"])).toBe("done");
    expect(computeJobStatus(["failed", "failed"])).toBe("failed");
    expect(computeJobStatus(["done", "failed"])).toBe("partial");
  });

  it("rolls back partial topic, steps, and questions on failure without touching published content", async () => {
    const publishedTopic = {
      id: 1,
      chapterId: 10,
      title: "Existing Published Topic",
      order: 1,
      status: "published",
    };
    const state: MemoryDbState = {
      nextId: 100,
      topics: [publishedTopic],
      steps: [
        { id: 2, topicId: 1, order: 1, title: "Published Step", status: "published" },
      ],
      questions: [
        { id: 3, stepId: 2, role: "primary", status: "published" },
      ],
      jobs: [],
      items: [],
      failQuestionInsertOnStepOrder: 2,
    };

    const db = createInMemoryGenerationDb(state);
    const valid = makeValidRawTopic();

    await expect(
      saveGeneratedTopic(db, {
        chapterId: 10,
        topic: {
          topic_title: valid.topic_title,
          steps: valid.steps.map((s) => ({
            title: s.title,
            theory_markdown: s.theory_markdown,
            spoken_text: s.spoken_text,
            formula: s.formula,
            primary_question: {
              type: s.primary_question.type as "mcq" | "fill_blank" | "numeric",
              payload: s.primary_question,
              explanation: s.primary_question.explanation,
              difficulty: s.primary_question.difficulty as "easy" | "medium",
            },
            alternative_question: null,
          })),
        },
      })
    ).rejects.toThrow(/Simulated question insert failure/);

    // Published content untouched; zero partial draft rows left behind.
    expect(state.topics).toEqual([publishedTopic]);
    expect(state.steps).toHaveLength(1);
    expect(state.questions).toHaveLength(1);
  });

  it("marks one failed topic without stopping another topic in the same job (job becomes partial)", async () => {
    const publishedTopic = {
      id: 1,
      chapterId: 10,
      title: "Already Published",
      order: 1,
      status: "published",
    };
    const state: MemoryDbState = {
      nextId: 50,
      topics: [publishedTopic],
      steps: [],
      questions: [],
      jobs: [
        {
          id: 10,
          subjectId: 1,
          chapterId: 10,
          language: "en",
          syllabusLabel: "Class 9",
          status: "pending",
          createdBy: "admin",
        },
      ],
      items: [
        {
          id: 11,
          jobId: 10,
          topicTitle: "Failing Topic",
          sourceText: "Short text.",
          status: "pending",
          attempts: 0,
          error: null,
          topicId: null,
        },
        {
          id: 12,
          jobId: 10,
          topicTitle: "Succeeding Topic",
          sourceText: "Speed is distance over time.",
          status: "pending",
          attempts: 0,
          error: null,
          topicId: null,
        },
      ],
    };

    const db = createInMemoryGenerationDb(state);
    const failingClient: GeminiClient = {
      async generateJson() {
        return JSON.stringify({ topic_title: "Bad", steps: [] });
      },
    };
    const succeedingClient: GeminiClient = {
      async generateJson() {
        return JSON.stringify(makeValidRawTopic());
      },
    };

    const job = state.jobs[0] as typeof schema.generationJobs.$inferSelect;
    const item1 = state.items[0] as typeof schema.generationJobItems.$inferSelect;
    const item2 = state.items[1] as typeof schema.generationJobItems.$inferSelect;

    const outcome1 = await processSingleJobItem(
      db,
      item1,
      job,
      "Physics",
      { client: failingClient, sleep: async () => undefined }
    );
    const outcome2 = await processSingleJobItem(
      db,
      item2,
      job,
      "Physics",
      { client: succeedingClient, sleep: async () => undefined }
    );

    expect(outcome1.status).toBe("failed");
    expect(outcome2.status).toBe("done");
    expect(outcome2.jobStatus).toBe("partial");
    expect(state.topics[0]).toEqual(publishedTopic);
    expect(state.topics).toHaveLength(2);
    expect(state.topics[1].status).toBe("draft");
    expect(state.topics[1].order).toBe(2);
    expect(state.steps.every((s) => s.status === "draft")).toBe(true);
    expect(state.questions.every((q) => q.status === "draft")).toBe(true);
  });
});
