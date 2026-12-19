import { readFile } from "node:fs/promises";
import path from "node:path";

import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "@/db/schema";
import {
  createGeminiClientFromEnv,
  splitChapterText,
  type GenerationLanguage,
} from "@/lib/generation";
import { extractTextFromBuffer } from "@/lib/generation/pdf";
import {
  createGenerationJob,
  getGenerationJob,
  getResumableJobItems,
  processSingleJobItem,
  refreshJobStatus,
} from "@/lib/generation/persistence";

dotenv.config({ path: ".env.local" });

interface CliArgs {
  subject?: string;
  chapter?: string;
  file?: string;
  lang?: string;
  syllabus?: string;
  job?: string;
  delayMs: number;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { delayMs: 1000 };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = argv[i + 1];

    switch (flag) {
      case "--subject":
        args.subject = next;
        i += 1;
        break;
      case "--chapter":
        args.chapter = next;
        i += 1;
        break;
      case "--file":
        args.file = next;
        i += 1;
        break;
      case "--lang":
        args.lang = next;
        i += 1;
        break;
      case "--syllabus":
        args.syllabus = next;
        i += 1;
        break;
      case "--job":
        args.job = next;
        i += 1;
        break;
      case "--delay-ms":
        args.delayMs = Number(next) || 1000;
        i += 1;
        break;
      default:
        break;
    }
  }

  return args;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveChapter(
  db: ReturnType<typeof drizzle<typeof schema>>,
  subjectId: number,
  chapterArg: string
): Promise<number> {
  if (chapterArg.startsWith("new:")) {
    const title = chapterArg.slice(4).trim().replace(/^["']|["']$/g, "");
    if (!title) {
      throw new Error('Empty chapter title. Use --chapter new:"Chapter Title".');
    }

    const latest = await db
      .select({ order: schema.chapters.order })
      .from(schema.chapters)
      .where(eq(schema.chapters.subjectId, subjectId))
      .orderBy(desc(schema.chapters.order))
      .limit(1);

    const nextOrder = latest.length > 0 ? latest[0].order + 1 : 1;

    const [created] = await db
      .insert(schema.chapters)
      .values({
        subjectId,
        title,
        order: nextOrder,
      })
      .returning();

    console.log(`Created chapter #${created.id}: "${created.title}"`);
    return created.id;
  }

  const chapterId = Number(chapterArg);
  if (!Number.isInteger(chapterId) || chapterId <= 0) {
    throw new Error(
      `Invalid --chapter value "${chapterArg}". Pass a numeric ID or new:"Title".`
    );
  }

  const [existing] = await db
    .select()
    .from(schema.chapters)
    .where(eq(schema.chapters.id, chapterId))
    .limit(1);

  if (!existing) {
    throw new Error(`Chapter #${chapterId} not found.`);
  }

  return existing.id;
}

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not defined.");
  }

  const client = createGeminiClientFromEnv(process.env);
  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });

  let jobId: number;

  if (args.job) {
    jobId = Number(args.job);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      throw new Error(`Invalid --job ID: "${args.job}".`);
    }
    const existing = await getGenerationJob(db, jobId);
    if (!existing) {
      throw new Error(`Generation job #${jobId} not found.`);
    }
    console.log(`Resuming generation job #${jobId}...`);
  } else {
    if (!args.subject || !args.chapter || !args.file || !args.lang || !args.syllabus) {
      throw new Error(
        'Usage:\n  pnpm generate --subject <slug> --chapter <id|new:"Title"> --file <path> --lang en|ml --syllabus "<label>"\n  pnpm generate --job <id>'
      );
    }

    if (args.lang !== "en" && args.lang !== "ml") {
      throw new Error(`Invalid --lang "${args.lang}". Must be "en" or "ml".`);
    }

    const [subject] = await db
      .select()
      .from(schema.subjects)
      .where(eq(schema.subjects.slug, args.subject))
      .limit(1);

    if (!subject) {
      throw new Error(`Subject with slug "${args.subject}" not found.`);
    }

    const chapterId = await resolveChapter(db, subject.id, args.chapter);
    const resolvedPath = path.resolve(process.cwd(), args.file);
    const buffer = new Uint8Array(await readFile(resolvedPath));
    const extracted = await extractTextFromBuffer(buffer, resolvedPath);
    const topics = splitChapterText(extracted);

    if (topics.length === 0) {
      throw new Error("No text content could be extracted from the input file.");
    }

    console.log(
      `Extracted ${extracted.length} chars into ${topics.length} topic chunk(s).`
    );

    const created = await createGenerationJob(db, {
      subjectId: subject.id,
      chapterId,
      language: args.lang as GenerationLanguage,
      syllabusLabel: args.syllabus,
      createdBy: "cli",
      topics,
    });

    jobId = created.job.id;
    console.log(`Created generation job #${jobId} with ${created.items.length} item(s).`);
  }

  const loaded = await getGenerationJob(db, jobId);
  if (!loaded) throw new Error(`Generation job #${jobId} disappeared.`);

  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, loaded.job.subjectId))
    .limit(1);

  if (!subject) {
    throw new Error(`Subject #${loaded.job.subjectId} not found.`);
  }

  const itemsToRun = await getResumableJobItems(db, jobId);
  if (itemsToRun.length === 0) {
    console.log(`No pending or failed items left in job #${jobId}.`);
    return;
  }

  for (let i = 0; i < itemsToRun.length; i += 1) {
    const item = itemsToRun[i];
    console.log(
      `[${i + 1}/${itemsToRun.length}] Generating "${item.topicTitle}" (item #${item.id})...`
    );

    const outcome = await processSingleJobItem(
      db,
      item,
      loaded.job,
      subject.name,
      { client }
    );

    if (outcome.status === "done") {
      console.log(
        `  ✓ Saved draft topic #${outcome.topicId} for "${outcome.topicTitle}".`
      );
    } else {
      console.error(
        `  ✗ Failed "${outcome.topicTitle}": ${outcome.error ?? "unknown error"}`
      );
    }

    if (i < itemsToRun.length - 1 && args.delayMs > 0) {
      await sleep(args.delayMs);
    }
  }

  const finalStatus = await refreshJobStatus(db, jobId);
  console.log(`Job #${jobId} finished with status: ${finalStatus}`);
};

void main().catch((error) => {
  console.error("Generation CLI failed:", error);
  process.exit(1);
});
