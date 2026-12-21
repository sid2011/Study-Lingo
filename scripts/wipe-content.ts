import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";
import { drizzle } from "drizzle-orm/neon-http";

import { MAX_HEARTS } from "@/constants";
import * as schema from "@/db/schema";

dotenv.config({ path: ".env.local" });

// Deletes ALL science lessons (seed and generated). Subjects stay.
const main = async () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not defined.");
  const db = drizzle(neon(url), { schema });
  const resetScores = process.argv.includes("--reset-scores");

  const chapters = await db.select().from(schema.chapters);
  const topics = await db.select().from(schema.topics);

  console.log(`Database: ${new URL(url).hostname}`);
  console.log(`Chapters: ${chapters.length}, topics: ${topics.length}`);
  for (const c of chapters) console.log(`  ${c.title}`);
  if (resetScores) {
    console.log("Also resets XP, hearts, streak and diamonds for ALL users.");
  }

  if (!process.argv.includes("--confirm")) {
    console.log("Nothing deleted. Run again with --confirm to delete.");
    return;
  }

  // Topics, steps, questions, progress and jobs are removed with the chapters.
  await db.delete(schema.chapters);

  if (resetScores) {
    await db.update(schema.userProgress).set({
      points: 0,
      hearts: MAX_HEARTS,
      streak: 0,
      bestStreak: 0,
      lastActiveDate: null,
      diamonds: 0,
    });
  }
  console.log("Deleted.");
};

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
