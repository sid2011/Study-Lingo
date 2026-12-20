"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import db from "@/db/drizzle";
import { getUserProgress } from "@/db/queries";
import { subjects, userProgress } from "@/db/schema";

export const selectScienceSubject = async (subjectId: number) => {
  const { userId } = await auth();
  const user = await currentUser();

  if (!userId || !user) throw new Error("Unauthorized.");

  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, subjectId));

  if (!subject) throw new Error("Subject not found.");

  const existing = await getUserProgress();

  if (existing) {
    await db
      .update(userProgress)
      .set({ activeSubjectId: subjectId })
      .where(eq(userProgress.userId, userId));
  } else {
    await db.insert(userProgress).values({
      userId,
      activeSubjectId: subjectId,
      userName: user.firstName || "User",
      userImageSrc: user.imageUrl || "/mascot.svg",
    });
  }

  revalidatePath("/courses");
  revalidatePath("/learn");
  redirect("/learn");
};