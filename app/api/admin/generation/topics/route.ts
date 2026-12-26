import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import db from "@/db/drizzle";
import { chapters, subjects, topics } from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export const GET = async () => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const rows = await db
    .select({
      id: topics.id,
      title: topics.title,
      status: topics.status,
      chapterId: chapters.id,
      chapter: chapters.title,
      subject: subjects.name,
    })
    .from(topics)
    .innerJoin(chapters, eq(topics.chapterId, chapters.id))
    .innerJoin(subjects, eq(chapters.subjectId, subjects.id))
    .orderBy(asc(subjects.name), asc(chapters.order), asc(topics.order));

  return NextResponse.json({ topics: rows });
};
