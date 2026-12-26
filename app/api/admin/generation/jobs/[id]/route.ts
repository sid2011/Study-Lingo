import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import db from "@/db/drizzle";
import {
  chapters,
  generationJobItems,
  generationJobs,
  topics,
} from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";
import { getGenerationJob } from "@/lib/generation/server";

export const GET = async (
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const data = await getGenerationJob(db, jobId);
  if (!data) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json(data);
};

// Reverses a generation job: deletes its generated topics, the job itself,
// and the chapter if nothing else remains in it.
export const DELETE = async (
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const [job] = await db
    .select()
    .from(generationJobs)
    .where(eq(generationJobs.id, jobId))
    .limit(1);

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const items = await db
    .select({ topicId: generationJobItems.topicId })
    .from(generationJobItems)
    .where(eq(generationJobItems.jobId, jobId));

  const topicIds = items
    .map((item) => item.topicId)
    .filter((topicId): topicId is number => topicId !== null);

  if (topicIds.length > 0) {
    await db.delete(topics).where(inArray(topics.id, topicIds));
  }

  await db.delete(generationJobs).where(eq(generationJobs.id, jobId));

  const [remainingTopic] = await db
    .select({ id: topics.id })
    .from(topics)
    .where(eq(topics.chapterId, job.chapterId))
    .limit(1);

  const [remainingJob] = await db
    .select({ id: generationJobs.id })
    .from(generationJobs)
    .where(eq(generationJobs.chapterId, job.chapterId))
    .limit(1);

  let chapterDeleted = false;
  if (!remainingTopic && !remainingJob) {
    await db.delete(chapters).where(eq(chapters.id, job.chapterId));
    chapterDeleted = true;
  }

  revalidatePath("/learn");
  revalidatePath("/courses");

  return NextResponse.json({
    ok: true,
    deletedTopics: topicIds.length,
    chapterDeleted,
  });
};
