import { asc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import db from "@/db/drizzle";
import { questions, steps, topics } from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";

type Context = { params: Promise<{ id: string }> };

const stepsOf = (topicId: number) =>
  db
    .select()
    .from(steps)
    .where(eq(steps.topicId, topicId))
    .orderBy(asc(steps.order));

export const GET = async (_req: NextRequest, { params }: Context) => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const topicId = Number((await params).id);
  if (!Number.isInteger(topicId) || topicId <= 0) {
    return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
  }

  const stepRows = await stepsOf(topicId);
  const questionRows = stepRows.length
    ? await db
        .select()
        .from(questions)
        .where(
          inArray(
            questions.stepId,
            stepRows.map((s) => s.id)
          )
        )
    : [];

  return NextResponse.json({
    steps: stepRows.map((step) => ({
      ...step,
      questions: questionRows.filter((q) => q.stepId === step.id),
    })),
  });
};

// Publishes the topic with all its steps and questions.
export const POST = async (_req: NextRequest, { params }: Context) => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const topicId = Number((await params).id);
  if (!Number.isInteger(topicId) || topicId <= 0) {
    return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
  }

  const ids = (await stepsOf(topicId)).map((s) => s.id);
  if (ids.length === 0) {
    return NextResponse.json({ error: "Topic has no steps." }, { status: 400 });
  }

  // The topic goes last: students see nothing until everything under it is ready.
  await db
    .update(questions)
    .set({ status: "published" })
    .where(inArray(questions.stepId, ids));
  await db
    .update(steps)
    .set({ status: "published" })
    .where(eq(steps.topicId, topicId));
  await db
    .update(topics)
    .set({ status: "published" })
    .where(eq(topics.id, topicId));

  revalidatePath("/learn");
  return NextResponse.json({ ok: true });
};
