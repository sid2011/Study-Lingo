import { cache } from "react";

import { auth } from "@clerk/nextjs/server";
import { and, asc, eq, inArray } from "drizzle-orm";

import db from "./drizzle";
import { getUserProgress } from "./queries";
import {
  chapters,
  questions,
  stepProgress,
  steps,
  subjects,
  topics,
} from "./schema";
import { getHandler } from "@/lib/science-handlers";

export const getScienceSubjects = cache(async () => {
  return db.select().from(subjects).orderBy(asc(subjects.id));
});

export const getScienceLearnData = cache(async () => {
  const { userId } = await auth();
  const progress = await getUserProgress();

  if (!userId || !progress?.activeSubjectId) return null;

  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, progress.activeSubjectId));

  if (!subject) return null;

  const chapterRows = await db
    .select()
    .from(chapters)
    .where(eq(chapters.subjectId, subject.id))
    .orderBy(asc(chapters.order));

  if (chapterRows.length === 0) {
    return { subject, units: [], activeTopicId: undefined };
  }

  const topicRows = await db
    .select()
    .from(topics)
    .where(
      and(
        inArray(
          topics.chapterId,
          chapterRows.map((c) => c.id)
        ),
        eq(topics.status, "published")
      )
    )
    .orderBy(asc(topics.order));

  const topicIds = topicRows.map((t) => t.id);

  const stepRows = topicIds.length
    ? await db
        .select({ id: steps.id, topicId: steps.topicId })
        .from(steps)
        .where(
          and(inArray(steps.topicId, topicIds), eq(steps.status, "published"))
        )
    : [];

  const stepIds = stepRows.map((s) => s.id);

  const doneRows = stepIds.length
    ? await db
        .select({ stepId: stepProgress.stepId })
        .from(stepProgress)
        .where(
          and(
            eq(stepProgress.userId, userId),
            inArray(stepProgress.stepId, stepIds),
            eq(stepProgress.status, "completed")
          )
        )
    : [];

  const done = new Set(doneRows.map((r) => r.stepId));

  const stepsByTopic = new Map<number, number[]>();
  for (const s of stepRows) {
    const list = stepsByTopic.get(s.topicId) ?? [];
    list.push(s.id);
    stepsByTopic.set(s.topicId, list);
  }

  const topicsWithStatus = topicRows
    .filter((t) => (stepsByTopic.get(t.id)?.length ?? 0) > 0)
    .map((t) => {
      const ids = stepsByTopic.get(t.id) ?? [];
      return {
        id: t.id,
        chapterId: t.chapterId,
        title: t.title,
        completed: ids.every((id) => done.has(id)),
      };
    });

  const units = chapterRows
    .map((ch) => ({
      id: ch.id,
      order: ch.order,
      title: ch.title,
      description: subject.name,
      lessons: topicsWithStatus.filter((t) => t.chapterId === ch.id),
    }))
    .filter((u) => u.lessons.length > 0);

  // Chapter by chapter: finish every tile in one before the next one opens.
  const activeTopicId = units
    .flatMap((u) => u.lessons)
    .find((t) => !t.completed)?.id;

  return { subject, units, activeTopicId };
});
export const getSciencePlayerData = cache(async (topicId: number) => {
  const { userId } = await auth();

  if (!userId) return null;

  const [topic] = await db
    .select()
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.status, "published")));

  if (!topic) return null;

  const stepRows = await db
    .select()
    .from(steps)
    .where(and(eq(steps.topicId, topicId), eq(steps.status, "published")))
    .orderBy(asc(steps.order));

  if (stepRows.length === 0) return null;

  const stepIds = stepRows.map((s) => s.id);

  const questionRows = await db
    .select()
    .from(questions)
    .where(
      and(inArray(questions.stepId, stepIds), eq(questions.status, "published"))
    );

  const doneRows = await db
    .select({ stepId: stepProgress.stepId })
    .from(stepProgress)
    .where(
      and(
        eq(stepProgress.userId, userId),
        inArray(stepProgress.stepId, stepIds),
        eq(stepProgress.status, "completed")
      )
    );

  const done = new Set(doneRows.map((r) => r.stepId));

  // toStudentView removes the correct answer; the explanation is never sent here.
  const toView = (q: (typeof questionRows)[number]) => ({
    id: q.id,
    type: q.type,
    view: getHandler(q.type)?.toStudentView(q.payload) ?? null,
  });

  const playerSteps = stepRows
    .map((step) => {
      const qs = questionRows.filter((q) => q.stepId === step.id);
      const primary = qs.find((q) => q.role === "primary");
      const alternative = qs.find((q) => q.role === "alternative");

      return {
        id: step.id,
        title: step.title,
        theory: step.theoryMarkdown,
         spoken: step.spokenText ?? null,
        formula: step.formula ?? null,
        primary: primary ? toView(primary) : null,
        alternative: alternative ? toView(alternative) : null,
        completed: done.has(step.id),
      };
    })
    .filter((s) => s.primary !== null);

  if (playerSteps.length === 0) return null;

  return { topic: { id: topic.id, title: topic.title }, steps: playerSteps };
});
