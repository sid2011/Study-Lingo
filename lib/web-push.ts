import 'server-only';

import * as webpush from 'web-push';
import type { PushSubscription } from 'web-push';

export type StreakPushPayload = {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  url?: string;
  tag?: string;
};

let configured = false;

function ensureVapidConfigured(): void {
  if (configured) return;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@studylingo.app";

  if (!publicKey || !privateKey) {
    throw new Error(
      "Missing VAPID keys. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY."
    );
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

export async function sendPushNotification(
  subscription: PushSubscription,
  payload: StreakPushPayload
): Promise<void> {
  ensureVapidConfigured();

  await webpush.sendNotification(subscription, JSON.stringify(payload), {
    TTL: 60 * 60 * 6, // 6 hours
    urgency: "high",
  });
}

export function isExpiredSubscriptionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const statusCode = (err as { statusCode?: number }).statusCode;
  return statusCode === 410 || statusCode === 404;
}
