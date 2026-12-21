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
  type TopicChunk,
} from "@/lib/generation";
import { chunkPages } from "@/lib/generation/page-chunks";
import {
  extractPagesFromPdf,
  extractTextFromBuffer,
} from "@/lib/generation/pdf";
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
  from?: number;
  to?: number;
  pagesPerChunk?: number;
  dryRun: boolean;
  delayMs: number;
}

const USAGE =
  'Usage:\n  pnpm generate --chapter <id|new:"Title"> --file <path> --lang en|ml --syllabus "<label>" [--subject <slug>] [--from <page> --to <page>] [--pages-per-chunk <n>] [--dry-run]\n  pnpm generate --job <id>';

function positiveInt(flag: string, value: string | undefined): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`${flag} needs a positive whole number (got "${value}").`);
  }
  return n;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { dryRun: false, delayMs: 1000 };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === "--") continue;
    if (flag === "--dry-run") {
      args.dryRun = true;
      continue;
    }

    const next = argv[i + 1];
    i += 1;

    switch (flag) {
      case "--subject":
        args.subject = next;
        break;
      case "--chapter":
        args.chapter = next;
        break;
      case "--file":
        args.file = next;
        break;
      case "--lang":
        args.lang = next;
        break;
      case "--syllabus":
        args.syllabus = next;
        break;
      case "--job":
        args.job = next;
        break;
      case "--from":
        args.from = positiveInt(flag, next);
        break;
      case "--to":
        args.to = positiveInt(flag, next);
        break;
      case "--pages-per-chunk":
        args.pagesPerChunk = positiveInt(flag, next);
        break;
      case "--delay-ms":
        args.delayMs = Number(next) || 1000;
        break;
      default:
        // Fail loudly: a silently ignored page flag would process the whole book.
        throw new Error(`Unknown option "${flag}".\n${USAGE}`);
    }
  }

  return args;
}

// textbooks/physics/textbook.pdf -> "physics"
function subjectFromPath(file: string): string {
  return path.basename(path.dirname(path.resolve(file))).toLowerCase();
}

async function loadChunks(args: CliArgs, file: string): Promise<TopicChunk[]> {
  const resolvedPath = path.resolve(process.cwd(), file);
  const buffer = new Uint8Array(await readFile(resolvedPath));

  if (!resolvedPath.toLowerCase().endsWith(".pdf")) {
    if (args.from || args.to || args.pagesPerChunk) {
      throw new Error("Page options work only with PDF files.");
    }
    return splitChapterText(
      await extractTextFromBuffer(buffer, resolvedPath)
    );
  }

  if (!args.from || !args.to) {
    throw new Error("For a PDF, pass both --from and --to.");
  }
  if (args.from > args.to) {
    throw new Error("--from must not be greater than --to.");
  }

  const pages = await extractPagesFromPdf(buffer);
  if (args.to > pages.length) {
    throw new Error(`--to is ${args.to} but the PDF has ${pages.length} pages.`);
  }

  return chunkPages(pages, {
    fromPage: args.from,
    toPage: args.to,
    pagesPerChunk: args.pagesPerChunk,
  });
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

  // Dry run: show the pieces only. No database writes, no Gemini calls.
  if (args.dryRun) {
    if (!args.file) throw new Error(USAGE);
    const chunks = await loadChunks(args, args.file);
    for (const chunk of chunks) {
      const preview = chunk.text.slice(0, 80).replace(/\s+/g, " ");
      console.log(`${chunk.title} (${chunk.text.length} chars): ${preview}`);
    }
    console.log(`${chunks.length} chunk(s). Nothing was saved or sent.`);
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not defined.");
  }

  const client = createGeminiClientFromEnv(process.env);
  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });

  let jobId: number;

  if (args.job) {
    jobId = positiveInt("--job", args.job);
    const existing = await getGenerationJob(db, jobId);
    if (!existing) {
      throw new Error(`Generation job #${jobId} not found.`);
    }
    console.log(`Resuming generation job #${jobId}...`);
  } else {
    if (!args.chapter || !args.file || !args.lang || !args.syllabus) {
      throw new Error(USAGE);
    }

    if (args.lang !== "en" && args.lang !== "ml") {
      throw new Error(`Invalid --lang "${args.lang}". Must be "en" or "ml".`);
    }

    const slug = args.subject ?? subjectFromPath(args.file);
    const [subject] = await db
      .select()
      .from(schema.subjects)
      .where(eq(schema.subjects.slug, slug))
      .limit(1);

    if (!subject) {
      throw new Error(`Subject with slug "${slug}" not found.`);
    }

    // Read the file before creating a chapter, so a bad file leaves no empty chapter.
    const topics = await loadChunks(args, args.file);
    if (topics.length === 0) {
      throw new Error("No text content could be extracted from the input file.");
    }
    console.log(`Prepared ${topics.length} topic chunk(s).`);

    const chapterId = await resolveChapter(db, subject.id, args.chapter);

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
        `  OK: saved draft topic #${outcome.topicId} for "${outcome.topicTitle}".`
      );
    } else {
      console.error(
        `  FAILED "${outcome.topicTitle}": ${outcome.error ?? "unknown error"}`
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
