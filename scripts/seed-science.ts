import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "@/db/schema";
import { createDefaultQuestionTypeRegistry } from "@/lib/questions";

import { SCIENCE_SEED_DATA, validateSeedData } from "./science-seed-data";

dotenv.config({ path: ".env.local" });

const main = async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not defined.");
  }

  const registry = createDefaultQuestionTypeRegistry();
  const validatedCount = validateSeedData(SCIENCE_SEED_DATA, registry);
  console.log(`Validated ${validatedCount} question payloads.`);

  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });

  for (const subjectData of SCIENCE_SEED_DATA) {
    const [subject] = await db
      .insert(schema.subjects)
      .values({
        name: subjectData.name,
        slug: subjectData.slug,
      })
      .onConflictDoUpdate({
        target: schema.subjects.slug,
        set: { name: subjectData.name },
      })
      .returning();

    for (const chapterData of subjectData.chapters) {
      const [chapter] = await db
        .insert(schema.chapters)
        .values({
          subjectId: subject.id,
          title: chapterData.title,
          order: chapterData.order,
        })
        .onConflictDoUpdate({
          target: [schema.chapters.subjectId, schema.chapters.order],
          set: { title: chapterData.title },
        })
        .returning();

      for (const topicData of chapterData.topics) {
        const [topic] = await db
          .insert(schema.topics)
          .values({
            chapterId: chapter.id,
            title: topicData.title,
            order: topicData.order,
            status: topicData.status,
            sourceNote: topicData.sourceNote,
          })
          .onConflictDoUpdate({
            target: [schema.topics.chapterId, schema.topics.order],
            set: {
              title: topicData.title,
              status: topicData.status,
              sourceNote: topicData.sourceNote,
            },
          })
          .returning();

        for (const stepData of topicData.steps) {
          const [step] = await db
            .insert(schema.steps)
            .values({
              topicId: topic.id,
              order: stepData.order,
              title: stepData.title,
              theoryMarkdown: stepData.theoryMarkdown,
              spokenText: stepData.spokenText,
              formula: stepData.formula,
              status: stepData.status,
            })
            .onConflictDoUpdate({
              target: [schema.steps.topicId, schema.steps.order],
              set: {
                title: stepData.title,
                theoryMarkdown: stepData.theoryMarkdown,
                spokenText: stepData.spokenText,
                formula: stepData.formula,
                status: stepData.status,
              },
            })
            .returning();

          for (const questionData of stepData.questions) {
            const validatedPayload = registry.validatePayload(
              questionData.type,
              questionData.payload
            ) as Record<string, unknown>;

            await db
              .insert(schema.questions)
              .values({
                stepId: step.id,
                role: questionData.role,
                type: questionData.type,
                payload: validatedPayload,
                explanation: questionData.explanation,
                difficulty: questionData.difficulty,
                status: questionData.status,
              })
              .onConflictDoUpdate({
                target: [schema.questions.stepId, schema.questions.role],
                set: {
                  type: questionData.type,
                  payload: validatedPayload,
                  explanation: questionData.explanation,
                  difficulty: questionData.difficulty,
                  status: questionData.status,
                },
              });
          }
        }
      }
    }
  }

  console.log("Science seed completed successfully.");
};

void main().catch((error) => {
  console.error("Failed to seed science data:", error);
  process.exit(1);
});
