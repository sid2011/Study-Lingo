import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getIsAdmin } from "@/lib/admin";
import { createGeminiClientFromEnv } from "@/lib/generation/server";

export const maxDuration = 60;

const requestSchema = z.object({
  pages: z.array(z.string()).min(1).max(600),
});

const resultSchema = z.object({
  chapters: z.array(
    z.object({
      title: z.string().min(1),
      from_page: z.number().int(),
      to_page: z.number().int(),
    })
  ),
});

const responseSchema = {
  type: "OBJECT",
  properties: {
    chapters: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          from_page: { type: "INTEGER" },
          to_page: { type: "INTEGER" },
        },
        required: ["title", "from_page", "to_page"],
      },
    },
  },
  required: ["chapters"],
};

export const POST = async (req: NextRequest) => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  try {
    const { pages } = requestSchema.parse(await req.json());
    const listing = pages
      .map((text, i) => `[PDF page ${i + 1}] ${text}`)
      .join("\n");

    const prompt = [
      "Below is the beginning of the text of every page of a school textbook.",
      "List its chapters in order.",
      "from_page and to_page must be the PDF page numbers given in square brackets, not numbers printed in the book.",
      "to_page is the last page of explanation, before the end-of-chapter exercises.",
      "Leave out the cover, preface, contents and index pages.",
      "",
      listing,
    ].join("\n");

    const client = createGeminiClientFromEnv(process.env);
    const raw = await client.generateJson({ prompt, responseSchema });
    const { chapters } = resultSchema.parse(JSON.parse(raw));

    return NextResponse.json({
      chapters: chapters.filter(
        (c) =>
          c.from_page >= 1 &&
          c.to_page <= pages.length &&
          c.from_page <= c.to_page
      ),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
};
