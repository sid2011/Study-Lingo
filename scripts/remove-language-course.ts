import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "@/db/schema";

dotenv.config({ path: ".env.local" });

// Removes the old language courses. Lists only, unless --confirm.
const main = async () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not defined.");
  const db = drizzle(neon(url), { schema });

  const courses = await db.select().from(schema.courses);
  console.log(`Database: ${new URL(url).hostname}`);
  console.log(`Courses to remove: ${courses.map((c) => c.title).join(", ")}`);

  if (!process.argv.includes("--confirm")) {
    console.log("Nothing deleted. Run again with --confirm to delete.");
    return;
  }

  // Detach users first. Deleting an active course would delete their progress.
  await db.update(schema.userProgress).set({ activeCourseId: null });
  await db.delete(schema.courses);
  console.log("Deleted.");
};

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
