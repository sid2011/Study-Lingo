import { asc, desc, eq, inArray } from "drizzle-orm";

import type db from "@/db/drizzle";
import * as schema from "@/db/schema";

import {
  generateTopic,
  type GenerateTopicDependencies,
} from "./generate-topic";
import type {
  GenerationLanguage,
  NormalizedGeneratedTopic,
  TopicChunk,
} from "./types";

export type GenerationDb = typeof db;

export type JobStatus = "pending" | "running" | "done" | "failed" | "partial";
export type JobItemStatus = "pending" | "running" | "done" | "failed";

export function computeJobStatus(statuses: JobItemStatus[]): JobStatus {
  if (statuses.length === 0) return "done";

  const hasPending = statuses.includes("pending");
  const hasRunning = statuses.includes("running");
  const hasDone = statuses.includes("done");
  const hasFailed = statuses.includes("failed");

  if (hasRunning) return "running";
  if (hasPending) {
    return hasDone || hasFailed ? "running" : "pending";
  }
  if (hasDone && hasFailed) return "partial";
  if (hasFailed) return "failed";
  return "done";
}

export interface SaveGeneratedTopicInput {
  chapterId: number;
  topic: NormalizedGeneratedTopic;
  sourceNote?: string | null;
}

/**
 * Persists a generated topic as draft rows only.
 * neon-http does not support interactive transactions, so inserts run sequentially
 * and the newly created Topic is deleted on any error (cascading to Steps & Questions).
 * Published content is never modified.
 */
export async function saveGeneratedTopic(
  db: GenerationDb,
  input: SaveGeneratedTopicInput
): Promise<{ topicId: number; stepCount: number; questionCount: number }> {
  const existingTopics = await db
    .select({ order: schema.topics.order })
    .from(schema.topics)
    .where(eq(schema.topics.chapterId, input.chapterId))
    .orderBy(desc(schema.topics.order))
    .limit(1);

  const nextOrder = existingTopics.length > 0 ? existingTopics[0].order + 1 : 1;

  const [createdTopic] = await db
    .insert(schema.topics)
    .values({
      chapterId: input.chapterId,
      title: input.topic.topic_title,
      order: nextOrder,
      status: "draft",
      sourceNote: input.sourceNote ?? null,
    })
    .returning();

  let questionCount = 0;

  try {
    for (let i = 0; i < input.topic.steps.length; i += 1) {
      const stepData = input.topic.steps[i];

      const [createdStep] = await db
        .insert(schema.steps)
        .values({
          topicId: createdTopic.id,
          order: i + 1,
          title: stepData.title,
          theoryMarkdown: stepData.theory_markdown,
          spokenText: stepData.spoken_text,
          formula: stepData.formula,
          status: "draft",
        })
        .returning();

      await db.insert(schema.questions).values({
        stepId: createdStep.id,
        role: "primary",
        type: stepData.primary_question.type,
        payload: stepData.primary_question.payload,
        explanation: stepData.primary_question.explanation,
        difficulty: stepData.primary_question.difficulty,
        status: "draft",
      });
      questionCount += 1;

      if (stepData.alternative_question) {
        await db.insert(schema.questions).values({
          stepId: createdStep.id,
          role: "alternative",
          type: stepData.alternative_question.type,
          payload: stepData.alternative_question.payload,
          explanation: stepData.alternative_question.explanation,
          difficulty: stepData.alternative_question.difficulty,
          status: "draft",
        });
        questionCount += 1;
      }
    }
  } catch (error) {
    // Cascade-delete the partial draft Topic so no orphan steps or questions remain.
    await db
      .delete(schema.topics)
      .where(eq(schema.topics.id, createdTopic.id));
    throw error;
  }

  return {
    topicId: createdTopic.id,
    stepCount: input.topic.steps.length,
    questionCount,
  };
}

export interface CreateGenerationJobInput {
  subjectId: number;
  chapterId: number;
  language: GenerationLanguage;
  syllabusLabel: string;
  createdBy: string;
  topics: TopicChunk[];
}

export async function createGenerationJob(
  db: GenerationDb,
  input: CreateGenerationJobInput
) {
  if (input.topics.length === 0) {
    throw new Error("Cannot create a generation job with zero topic chunks.");
  }

  const [job] = await db
    .insert(schema.generationJobs)
    .values({
      subjectId: input.subjectId,
      chapterId: input.chapterId,
      language: input.language,
      syllabusLabel: input.syllabusLabel,
      status: "pending",
      createdBy: input.createdBy,
    })
    .returning();

  const items = await db
    .insert(schema.generationJobItems)
    .values(
      input.topics.map((topic) => ({
        jobId: job.id,
        topicTitle: topic.title,
        sourceText: topic.text,
        status: "pending" as const,
        attempts: 0,
      }))
    )
    .returning();

  return { job, items };
}

export async function getGenerationJob(db: GenerationDb, jobId: number) {
  const [job] = await db
    .select()
    .from(schema.generationJobs)
    .where(eq(schema.generationJobs.id, jobId))
    .limit(1);

  if (!job) return null;

  const items = await db
    .select()
    .from(schema.generationJobItems)
    .where(eq(schema.generationJobItems.jobId, jobId))
    .orderBy(asc(schema.generationJobItems.id));

  return { job, items };
}

export async function refreshJobStatus(
  db: GenerationDb,
  jobId: number
): Promise<JobStatus> {
  const items = await db
    .select({ status: schema.generationJobItems.status })
    .from(schema.generationJobItems)
    .where(eq(schema.generationJobItems.jobId, jobId));

  const nextStatus = computeJobStatus(
    items.map((item) => item.status as JobItemStatus)
  );

  await db
    .update(schema.generationJobs)
    .set({ status: nextStatus })
    .where(eq(schema.generationJobs.id, jobId));

  return nextStatus;
}

export interface ProcessItemOutcome {
  itemId: number;
  topicTitle: string;
  status: "done" | "failed";
  topicId: number | null;
  error: string | null;
  jobStatus: JobStatus;
}

export async function processSingleJobItem(
  db: GenerationDb,
  item: typeof schema.generationJobItems.$inferSelect,
  job: typeof schema.generationJobs.$inferSelect,
  subjectName: string,
  deps: GenerateTopicDependencies
): Promise<ProcessItemOutcome> {
  await db
    .update(schema.generationJobItems)
    .set({
      status: "running",
      attempts: item.attempts + 1,
      error: null,
    })
    .where(eq(schema.generationJobItems.id, item.id));

  await db
    .update(schema.generationJobs)
    .set({ status: "running" })
    .where(eq(schema.generationJobs.id, job.id));

  const result = await generateTopic(
    {
      topicTitle: item.topicTitle,
      topicText: item.sourceText,
      language: job.language as GenerationLanguage,
      syllabusLabel: job.syllabusLabel,
      subject: subjectName,
    },
    deps
  );

  if (!result.ok) {
    const errorMessage = result.errors.join("; ");
    await db
      .update(schema.generationJobItems)
      .set({
        status: "failed",
        error: errorMessage,
      })
      .where(eq(schema.generationJobItems.id, item.id));

    const jobStatus = await refreshJobStatus(db, job.id);
    return {
      itemId: item.id,
      topicTitle: item.topicTitle,
      status: "failed",
      topicId: null,
      error: errorMessage,
      jobStatus,
    };
  }

  try {
    const saved = await saveGeneratedTopic(db, {
      chapterId: job.chapterId,
      topic: result.data,
      sourceNote: `Generated by job #${job.id} (${job.syllabusLabel}, ${job.language})`,
    });

    await db
      .update(schema.generationJobItems)
      .set({
        status: "done",
        topicId: saved.topicId,
        error: null,
      })
      .where(eq(schema.generationJobItems.id, item.id));

    const jobStatus = await refreshJobStatus(db, job.id);
    return {
      itemId: item.id,
      topicTitle: item.topicTitle,
      status: "done",
      topicId: saved.topicId,
      error: null,
      jobStatus,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db
      .update(schema.generationJobItems)
      .set({
        status: "failed",
        error: `Failed to save generated topic: ${message}`,
      })
      .where(eq(schema.generationJobItems.id, item.id));

    const jobStatus = await refreshJobStatus(db, job.id);
    return {
      itemId: item.id,
      topicTitle: item.topicTitle,
      status: "failed",
      topicId: null,
      error: `Failed to save generated topic: ${message}`,
      jobStatus,
    };
  }
}

export async function processNextJobItem(
  db: GenerationDb,
  jobId: number,
  deps: GenerateTopicDependencies,
  includeFailed = false
): Promise<
  | { processed: false; jobStatus: JobStatus }
  | { processed: true; outcome: ProcessItemOutcome }
> {
  const loaded = await getGenerationJob(db, jobId);
  if (!loaded) {
    throw new Error(`Generation job ${jobId} not found.`);
  }

  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, loaded.job.subjectId))
    .limit(1);

  if (!subject) {
    throw new Error(`Subject ${loaded.job.subjectId} not found.`);
  }

  const allowedStatuses: JobItemStatus[] = includeFailed
    ? ["pending", "failed"]
    : ["pending"];

  const [nextItem] = await db
    .select()
    .from(schema.generationJobItems)
    .where(eq(schema.generationJobItems.jobId, jobId))
    .orderBy(asc(schema.generationJobItems.id))
    .then((rows) =>
      rows.filter((row) =>
        allowedStatuses.includes(row.status as JobItemStatus)
      )
    );

  if (!nextItem) {
    const jobStatus = await refreshJobStatus(db, jobId);
    return { processed: false, jobStatus };
  }

  const outcome = await processSingleJobItem(
    db,
    nextItem,
    loaded.job,
    subject.name,
    deps
  );

  return { processed: true, outcome };
}

export async function getResumableJobItems(db: GenerationDb, jobId: number) {
  return db
    .select()
    .from(schema.generationJobItems)
    .where(eq(schema.generationJobItems.jobId, jobId))
    .orderBy(asc(schema.generationJobItems.id))
    .then((rows) =>
      rows.filter((row) =>
        ["pending", "failed"].includes(row.status)
      )
    );
}

// Keep unused import check happy if tree-shaking differs.
void inArray;
