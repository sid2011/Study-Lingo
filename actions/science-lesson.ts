"use server";

import { auth } from "@clerk/nextjs/server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import db from "@/db/drizzle";
import { getUserProgress, getUserSubscription } from "@/db/queries";
import {
  attempts,
  questions,
  stepProgress,
  steps,
  topics,
  userProgress,
} from "@/db/schema";
import { getHandler } from "@/lib/science-handlers";

const POINTS_PER_STEP = 10;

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

  const progress = await getUserProgress();
  const subscription = await getUserSubscription();

  if (!progress) throw new Error("User progress not found.");

  const isPro = !!subscription?.isActive;

  if (!isPro && progress.hearts === 0) return { error: "hearts" as const };

  let isCorrect = false;

  try {
    isCorrect = handler.checkAnswer(row.question.payload, answer).isCorrect;
  } catch {
    isCorrect = false;
  }

  const stepId = row.question.stepId;

  const [existing] = await db
    .select({ status: stepProgress.status })
    .from(stepProgress)
    .where(
      and(eq(stepProgress.userId, userId), eq(stepProgress.stepId, stepId))
    );

  const alreadyCompleted = existing?.status === "completed";

  const [previous] = await db
    .select({ value: count() })
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.stepId, stepId)));

      const attemptsBefore = Number(previous?.value ?? 0);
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

  // XP only the first time a step is completed. A heart is lost only for a wrong
  // answer on a step that is not completed yet (practice is free), never for subscribers.
  const pointsEarned = isCorrect && !alreadyCompleted ? POINTS_PER_STEP : 0;
    const loseHeart = !isCorrect && attemptsBefore === 0 && !isPro;
  const newHearts = loseHeart
    ? Math.max(progress.hearts - 1, 0)
    : progress.hearts;

  if (pointsEarned > 0 || loseHeart) {
    await db
      .update(userProgress)
      .set({ hearts: newHearts, points: progress.points + pointsEarned })
      .where(eq(userProgress.userId, userId));
  }

  revalidatePath("/learn");
  revalidatePath("/quests");
  revalidatePath("/leaderboard");
  revalidatePath("/shop");

  return {
    error: null,
    isCorrect,
    explanation: row.question.explanation,
    hearts: newHearts,
    pointsEarned,
  };
};