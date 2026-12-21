import { eq } from "drizzle-orm";

import db from "./drizzle";
import { subjects } from "./schema";

// The active subject, in the shape the progress bar expects.
export const getActiveSubjectCard = async (subjectId?: number | null) => {
  if (!subjectId) return null;

  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, subjectId));

  if (!subject) return null;

  return {
    id: 0,
    title: subject.name,
    imageSrc: subject.slug === "physics" ? "/physics.jpg" : "/mascot.svg",
  };
};
