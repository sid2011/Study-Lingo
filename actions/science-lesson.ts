"use server";

import { auth } from "@clerk/nextjs/server";
import { and, count, eq, isNull, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import db from "@/db/drizzle";
import { getUserProgress, getUserSubscription } from "@/db/queries";
import {
  attempts,
  pushSubscriptions,
  questions,
  stepProgress,
  steps,
  topics,
  userProgress,
} from "@/db/schema";
import { getHandler } from "@/lib/science-handlers";
import { indiaDate, nextStreak } from "@/lib/streak";

const POINTS_PER_STEP = 10;

export const submitScienceAnswer = async (
  questionId: number,
  answer: Record<string, unknown> | unknown[] | string | number | boolean | null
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
  const attemptAnswer: Record<string, unknown> =
    typeof answer === "object" && answer !== null && !Array.isArray(answer)
      ? answer
      : { value: answer };

  await db.insert(attempts).values({
    userId,
    questionId,
    stepId,
    answer: attemptAnswer,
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

  // The first correct answer of the day extends the streak.
  let diamondsEarned = 0;
  let newStreak: number | null = null;
  const now = new Date();
  const today = indiaDate(now);

  if (isCorrect) {
    let latestStreak = progress.streak;

    if (progress.lastActiveDate !== today) {
      const next = nextStreak(progress.streak, progress.lastActiveDate, today);

      // The date condition stops two quick answers from paying twice.
      const updated = await db
        .update(userProgress)
        .set({
          streak: next.streak,
          bestStreak: Math.max(progress.bestStreak, next.streak),
          lastActiveDate: today,
          lastLessonCompletedAt: now,
          diamonds: sql`${userProgress.diamonds} + ${next.diamonds}`,
        })
        .where(
          and(
            eq(userProgress.userId, userId),
            or(
              isNull(userProgress.lastActiveDate),
              ne(userProgress.lastActiveDate, today)
            )
          )
        )
        .returning({ userId: userProgress.userId });

      if (updated.length > 0) {
        diamondsEarned = next.diamonds;
        newStreak = next.streak;
        latestStreak = next.streak;
      } else {
        await db
          .update(userProgress)
          .set({ lastLessonCompletedAt: now })
          .where(eq(userProgress.userId, userId));
      }
    } else {
      await db
        .update(userProgress)
        .set({ lastLessonCompletedAt: now })
        .where(eq(userProgress.userId, userId));
    }

    // Keep push subscription metadata in sync with latest completion timestamp and streak.
    await db
      .update(pushSubscriptions)
      .set({
        lastLessonCompletedAt: now,
        currentStreak: latestStreak,
      })
      .where(eq(pushSubscriptions.userId, userId));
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
    diamondsEarned,
    newStreak,
  };
};
