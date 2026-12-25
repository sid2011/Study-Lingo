import { auth } from "@clerk/nextjs/server";
import { and, count, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import db from "@/db/drizzle";
import { pushSubscriptions, userProgress } from "@/db/schema";
import { currentStreak, indiaDate } from "@/lib/streak";

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

const deleteSchema = z
  .object({
    endpoint: z.string().url().optional(),
  })
  .optional();

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [row] = await db
    .select({ value: count() })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));

  const subCount = Number(row?.value ?? 0);
  return NextResponse.json({ subscribed: subCount > 0, count: subCount });
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid push subscription payload" },
      { status: 400 }
    );
  }

  const { endpoint, keys } = parsed.data;

  const [progress] = await db
    .select({
      streak: userProgress.streak,
      lastActiveDate: userProgress.lastActiveDate,
      lastLessonCompletedAt: userProgress.lastLessonCompletedAt,
    })
    .from(userProgress)
    .where(eq(userProgress.userId, userId));

  const effectiveStreak = progress
    ? currentStreak(
        progress.streak,
        progress.lastActiveDate,
        indiaDate(new Date())
      )
    : 0;

  const lastLessonCompletedAt = progress?.lastLessonCompletedAt ?? null;

  await db
    .insert(pushSubscriptions)
    .values({
      userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      currentStreak: effectiveStreak,
      lastLessonCompletedAt,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId,
        p256dh: keys.p256dh,
        auth: keys.auth,
        currentStreak: effectiveStreak,
        lastLessonCompletedAt,
        updatedAt: new Date(),
      },
    });

  return NextResponse.json({
    ok: true,
    currentStreak: effectiveStreak,
    lastLessonCompletedAt,
  });
}

export async function DELETE(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown = undefined;
  try {
    const text = await req.text();
    if (text) rawBody = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const endpoint = parsed.data?.endpoint;

  await db
    .delete(pushSubscriptions)
    .where(
      endpoint
        ? and(
            eq(pushSubscriptions.userId, userId),
            eq(pushSubscriptions.endpoint, endpoint)
          )
        : eq(pushSubscriptions.userId, userId)
    );

  return NextResponse.json({ ok: true });
}
