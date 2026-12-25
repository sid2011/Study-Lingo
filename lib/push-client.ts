"use client";

export type PushSupportState =
  | "supported"
  | "unsupported"
  | "ios-needs-install";

export function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

export function getPushSupportState(): PushSupportState {
  if (typeof window === "undefined") return "unsupported";

  // iPhones/iPads only allow Web Push when installed to the Home Screen.
  if (isIosDevice() && !isStandalonePwa()) {
    return "ios-needs-install";
  }

  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }

  return "supported";
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));

  for (let i = 0; i < rawData.length; i++) {
    output[i] = rawData.charCodeAt(i);
  }

  return output;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (!existing) {
    await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  }
  return navigator.serviceWorker.ready;
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (getPushSupportState() !== "supported") return null;

  try {
    const registration = await getReadyRegistration();
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeToPush(): Promise<
  | { ok: true }
  | {
      ok: false;
      reason:
        | "unsupported"
        | "ios-needs-install"
        | "denied"
        | "missing-key"
        | "error";
      message: string;
    }
> {
  const support = getPushSupportState();
  if (support === "ios-needs-install") {
    return {
      ok: false,
      reason: "ios-needs-install",
      message:
        "On iPhone, tap Share then Add to Home Screen first to enable push reminders.",
    };
  }
  if (support === "unsupported") {
    return {
      ok: false,
      reason: "unsupported",
      message: "Push notifications are not supported in this browser.",
    };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return {
      ok: false,
      reason: "missing-key",
      message: "Push notifications are not configured yet (missing VAPID key).",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      reason: "denied",
      message:
        permission === "denied"
          ? "Notifications are blocked. Enable them in your browser settings."
          : "Notification permission was dismissed.",
    };
  }

  try {
    const registration = await getReadyRegistration();
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      return {
        ok: false,
        reason: "error",
        message: data?.error || "Could not save your notification settings.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "error",
      message: "Could not enable reminders. Please try again.",
    };
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (getPushSupportState() !== "supported") return false;

  try {
    const subscription = await getExistingPushSubscription();
    const endpoint = subscription?.endpoint;

    if (subscription) {
      await subscription.unsubscribe();
    }

    const res = await fetch("/api/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(endpoint ? { endpoint } : {}),
    });

    return res.ok;
  } catch {
    return false;
  }
}
