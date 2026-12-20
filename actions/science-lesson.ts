"use server";

import { auth } from "@clerk/nextjs/server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import db from "@/db/drizzle";
import { attempts, questions, stepProgress, steps, topics } from "@/db/schema";
import { getHandler } from "@/lib/science-handlers";

export const submitScienceAnswer = async (
  questionId: number,
  answer: unknown
) => {
  const { userId } = await auth();

  if (!userId) throw new Error("Unauthorized.");

  const [row] = await db
    .select({
      question: questions,
      stepStatus: steps.status,
      topicStatus: topics.status,
    })
    .from(questions)
    .innerJoin(steps, eq(questions.stepId, steps.id))
    .innerJoin(topics, eq(steps.topicId, topics.id))
    .where(eq(questions.id, questionId));

  if (
    !row ||
    row.question.status !== "published" ||
    row.stepStatus !== "published" ||
    row.topicStatus !== "published"
  )
    throw new Error("Question not found.");

  const handler = getHandler(row.question.type);

  if (!handler) throw new Error("Unsupported question type.");

  let isCorrect = false;

  try {
    isCorrect = handler.checkAnswer(row.question.payload, answer).isCorrect;
  } catch {
    isCorrect = false;
  }

  const stepId = row.question.stepId;

  const [previous] = await db
    .select({ value: count() })
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.stepId, stepId)));

  await db.insert(attempts).values({
    userId,
    questionId,
    stepId,
    answer,
    isCorrect,
    attemptNumber: Number(previous?.value ?? 0) + 1,
  });

  // The first attempt creates the row, so first_try_correct is set once and never changed.
  await db
    .insert(stepProgress)
    .values({
      userId,
      stepId,
      status: isCorrect ? "completed" : "theory_seen",
      firstTryCorrect: isCorrect,
    })
    .onConflictDoNothing({
      target: [stepProgress.userId, stepProgress.stepId],
    });

  if (isCorrect) {
    await db
      .update(stepProgress)
      .set({ status: "completed", updatedAt: new Date() })
      .where(
        and(eq(stepProgress.userId, userId), eq(stepProgress.stepId, stepId))
      );
  }

  revalidatePath("/learn");

  return { isCorrect, explanation: row.question.explanation };
};