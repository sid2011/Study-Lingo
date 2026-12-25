import { timingSafeEqual } from "crypto";

import { eq, isNull, lte, or } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";

import db from "@/db/drizzle";
import { pushSubscriptions, userProgress } from "@/db/schema";
import { currentStreak, indiaDate } from "@/lib/streak";
import {
  isExpiredSubscriptionError,
  sendPushNotification,
} from "@/lib/web-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TWENTY_HOURS_MS = 20 * 60 * 60 * 1000;

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const authHeader = req.headers.get("authorization");
  if (!authHeader) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authHeader);

  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

async function handleStreakReminder(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - TWENTY_HOURS_MS);
  const today = indiaDate(now);

  // Pull candidate subscriptions where no lesson was completed in the last 20 hours.
  const rows = await db
    .select({
      id: pushSubscriptions.id,
      userId: pushSubscriptions.userId,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
      subStreak: pushSubscriptions.currentStreak,
      subLastCompletedAt: pushSubscriptions.lastLessonCompletedAt,
      progressStreak: userProgress.streak,
      progressLastActiveDate: userProgress.lastActiveDate,
      progressLastCompletedAt: userProgress.lastLessonCompletedAt,
    })
    .from(pushSubscriptions)
    .leftJoin(userProgress, eq(pushSubscriptions.userId, userProgress.userId))
    .where(
      or(
        lte(userProgress.lastLessonCompletedAt, cutoff),
        isNull(userProgress.lastLessonCompletedAt)
      )
    );

  let eligible = 0;
  let sent = 0;
  let removed = 0;
  let failed = 0;

  await Promise.allSettled(
    rows.map(async (row) => {
      // Double-check completion timestamp fallback on the subscription row.
      const lastCompleted =
        row.progressLastCompletedAt ?? row.subLastCompletedAt;
      if (lastCompleted && lastCompleted.getTime() > cutoff.getTime()) {
        return;
      }
      // Guard for pre-migration users whose lastLessonCompletedAt is still null.
      if (!lastCompleted && row.progressLastActiveDate === today) {
        return;
      }

      // Compute the real live streak (resets to 0 if a full day was already missed).
      const liveStreak =
        row.progressStreak !== null
          ? currentStreak(row.progressStreak, row.progressLastActiveDate, today)
          : row.subStreak;

      if (liveStreak <= 0) return;

      eligible += 1;

      const streakLabel =
        liveStreak === 1 ? "1-day streak" : `${liveStreak}-day streak`;

      try {
        await sendPushNotification(
          {
            endpoint: row.endpoint,
            keys: {
              p256dh: row.p256dh,
              auth: row.auth,
            },
          },
          {
            title: `🔥 Don't lose your ${streakLabel}!`,
            body: "Complete 1 quick science lesson before midnight to keep it alive.",
            icon: "/icon-192.png",
            badge: "/badge-72.png",
            url: "/learn",
            tag: "streak-reminder",
          }
        );
        sent += 1;
      } catch (err) {
        if (isExpiredSubscriptionError(err)) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.id, row.id));
          removed += 1;
        } else {
          failed += 1;
        }
      }
    })
  );

  return NextResponse.json({
    ok: true,
    checked: rows.length,
    eligible,
    sent,
    removed,
    failed,
  });
}

export async function GET(req: NextRequest) {
  return handleStreakReminder(req);
}

export async function POST(req: NextRequest) {
  return handleStreakReminder(req);
}
