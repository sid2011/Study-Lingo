import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import db from "@/db/drizzle";
import { chapters } from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";

type Context = { params: Promise<{ id: string }> };

// Reverses/deletes an entire chapter and cascades to its topics, steps,
// questions, and generation jobs.
export const DELETE = async (_req: NextRequest, { params }: Context) => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const chapterId = Number((await params).id);
  if (!Number.isInteger(chapterId) || chapterId <= 0) {
    return NextResponse.json({ error: "Invalid chapter ID." }, { status: 400 });
  }

  const deleted = await db
    .delete(chapters)
    .where(eq(chapters.id, chapterId))
    .returning({ id: chapters.id, title: chapters.title });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Chapter not found." }, { status: 404 });
  }

  revalidatePath("/learn");
  revalidatePath("/courses");

  return NextResponse.json({ ok: true, chapter: deleted[0] });
};
