import { asc, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";

import db from "@/db/drizzle";
import { chapters, generationJobs, subjects } from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export const GET = async () => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const jobs = await db
    .select({
      id: generationJobs.id,
      status: generationJobs.status,
      title: chapters.title,
      subject: subjects.name,
    })
    .from(generationJobs)
    .innerJoin(chapters, eq(generationJobs.chapterId, chapters.id))
    .innerJoin(subjects, eq(generationJobs.subjectId, subjects.id))
    .where(ne(generationJobs.status, "done"))
    .orderBy(asc(generationJobs.id));

  return NextResponse.json({ jobs });
};
