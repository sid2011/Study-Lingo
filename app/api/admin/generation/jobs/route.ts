import { auth } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import db from "@/db/drizzle";
import { chapters, subjects } from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";
import { extractTextFromBuffer } from "@/lib/generation/pdf";
import {
  createGenerationJob,
  splitChapterText,
} from "@/lib/generation/server";

const manualTopicSchema = z.object({
  title: z.string().min(1),
  text: z.string().min(1),
});

const jsonRequestSchema = z.object({
  subjectSlug: z.string().min(1).optional(),
  subjectId: z.number().int().positive().optional(),
  chapterId: z.number().int().positive().optional(),
  newChapterTitle: z.string().min(1).optional(),
  language: z.enum(["en", "ml"]),
  syllabusLabel: z.string().min(1),
  text: z.string().optional(),
  topics: z.array(manualTopicSchema).optional(),
});

async function resolveSubjectAndChapter(params: {
  subjectSlug?: string;
  subjectId?: number;
  chapterId?: number;
  newChapterTitle?: string;
}) {
  const [subject] = params.subjectId
    ? await db
        .select()
        .from(subjects)
        .where(eq(subjects.id, params.subjectId))
        .limit(1)
    : params.subjectSlug
      ? await db
          .select()
          .from(subjects)
          .where(eq(subjects.slug, params.subjectSlug))
          .limit(1)
      : [];

  if (!subject) {
    return { error: "Subject not found." as const };
  }

  if (params.chapterId) {
    const [chapter] = await db
      .select()
      .from(chapters)
      .where(eq(chapters.id, params.chapterId))
      .limit(1);

    if (!chapter || chapter.subjectId !== subject.id) {
      return { error: "Chapter not found for this subject." as const };
    }

    return { subject, chapterId: chapter.id };
  }

  if (params.newChapterTitle) {
    const latest = await db
      .select({ order: chapters.order })
      .from(chapters)
      .where(eq(chapters.subjectId, subject.id))
      .orderBy(desc(chapters.order))
      .limit(1);

    const nextOrder = latest.length > 0 ? latest[0].order + 1 : 1;
    const [created] = await db
      .insert(chapters)
      .values({
        subjectId: subject.id,
        title: params.newChapterTitle.trim(),
        order: nextOrder,
      })
      .returning();

    return { subject, chapterId: created.id };
  }

  return { error: "Provide either chapterId or newChapterTitle." as const };
}

export const POST = async (req: NextRequest) => {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const { userId } = await auth();
  const contentType = req.headers.get("content-type") ?? "";

  try {
    let subjectSlug: string | undefined;
    let subjectId: number | undefined;
    let chapterId: number | undefined;
    let newChapterTitle: string | undefined;
    let language: "en" | "ml";
    let syllabusLabel: string;
    let topics: Array<{ title: string; text: string }>;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const rawSubjectSlug = form.get("subjectSlug");
      const rawSubjectId = form.get("subjectId");
      const rawChapterId = form.get("chapterId");
      const rawNewChapterTitle = form.get("newChapterTitle");
      const rawLanguage = form.get("language");
      const rawSyllabus = form.get("syllabusLabel");
      const rawText = form.get("text");
      const file = form.get("file");

      if (rawLanguage !== "en" && rawLanguage !== "ml") {
        return NextResponse.json(
          { error: 'language must be "en" or "ml".' },
          { status: 400 }
        );
      }

      if (typeof rawSyllabus !== "string" || !rawSyllabus.trim()) {
        return NextResponse.json(
          { error: "syllabusLabel is required." },
          { status: 400 }
        );
      }

      subjectSlug =
        typeof rawSubjectSlug === "string" && rawSubjectSlug.trim()
          ? rawSubjectSlug.trim()
          : undefined;
      subjectId =
        typeof rawSubjectId === "string" && rawSubjectId.trim()
          ? Number(rawSubjectId)
          : undefined;
      chapterId =
        typeof rawChapterId === "string" && rawChapterId.trim()
          ? Number(rawChapterId)
          : undefined;
      newChapterTitle =
        typeof rawNewChapterTitle === "string" && rawNewChapterTitle.trim()
          ? rawNewChapterTitle.trim()
          : undefined;
      language = rawLanguage;
      syllabusLabel = rawSyllabus.trim();

      let extractedText = "";
      if (file instanceof File) {
        const buffer = new Uint8Array(await file.arrayBuffer());
        extractedText = await extractTextFromBuffer(buffer, file.name);
      } else if (typeof rawText === "string") {
        extractedText = rawText;
      }

            topics = splitChapterText(extractedText, { maxChunkChars: 7000 });
    } else {
      const body = await req.json();
      const parsed = jsonRequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid request body.", issues: parsed.error.issues },
          { status: 400 }
        );
      }

      subjectSlug = parsed.data.subjectSlug;
      subjectId = parsed.data.subjectId;
      chapterId = parsed.data.chapterId;
      newChapterTitle = parsed.data.newChapterTitle;
      language = parsed.data.language;
      syllabusLabel = parsed.data.syllabusLabel;

      if (parsed.data.topics && parsed.data.topics.length > 0) {
        topics = parsed.data.topics;
      } else if (parsed.data.text && parsed.data.text.trim()) {
               topics = splitChapterText(parsed.data.text, { maxChunkChars: 7000 });
      } else {
        return NextResponse.json(
          { error: "Provide either non-empty text or topics." },
          { status: 400 }
        );
      }
    }

    if (topics.length === 0) {
      return NextResponse.json(
        { error: "No topic chunks could be extracted." },
        { status: 400 }
      );
    }

    const resolved = await resolveSubjectAndChapter({
      subjectSlug,
      subjectId,
      chapterId,
      newChapterTitle,
    });

    if ("error" in resolved) {
      return NextResponse.json({ error: resolved.error }, { status: 400 });
    }

    const created = await createGenerationJob(db, {
      subjectId: resolved.subject.id,
      chapterId: resolved.chapterId,
      language,
      syllabusLabel,
      createdBy: userId ?? "admin",
      topics,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
};
