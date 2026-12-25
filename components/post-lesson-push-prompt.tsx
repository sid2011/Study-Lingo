"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { Bell, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  getExistingPushSubscription,
  getPushSupportState,
  subscribeToPush,
  type PushSupportState,
} from "@/lib/push-client";

const DISMISS_KEY = "streak-push-prompt-dismissed";

const emptySubscribe = () => () => {};

function isDismissedOnClient(): boolean {
  try {
    return Boolean(localStorage.getItem(DISMISS_KEY));
  } catch {
    return false;
  }
}

export const PostLessonPushPrompt = () => {
  const support = useSyncExternalStore<PushSupportState>(
    emptySubscribe,
    getPushSupportState,
    () => "unsupported"
  );
  const dismissedInitially = useSyncExternalStore(
    emptySubscribe,
    isDismissedOnClient,
    () => true
  );
  const deniedInitially = useSyncExternalStore(
    emptySubscribe,
    () =>
      getPushSupportState() === "supported" &&
      Notification.permission === "denied",
    () => false
  );

  const [dismissed, setDismissed] = useState(false);
  const [alreadySubscribed, setAlreadySubscribed] = useState<boolean | null>(
    null
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (dismissedInitially || deniedInitially || support !== "supported") {
      return;
    }

    let active = true;
    void getExistingPushSubscription().then((sub) => {
      if (active) setAlreadySubscribed(Boolean(sub));
    });

    return () => {
      active = false;
    };
  }, [dismissedInitially, deniedInitially, support]);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  };

  const enable = async () => {
    setLoading(true);
    try {
      const result = await subscribeToPush();
      if (result.ok) {
        toast.success(
          "Streak reminders enabled! We'll nudge you before midnight."
        );
        dismiss();
      } else {
        toast.error(result.message);
        if (result.reason === "denied") {
          dismiss();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const visible =
    !dismissed &&
    !dismissedInitially &&
    !deniedInitially &&
    (support === "ios-needs-install" ||
      (support === "supported" && alreadySubscribed === false));

  if (!visible) return null;

  return (
    <div className="w-full rounded-2xl border-2 border-green-200 bg-green-50 p-4 text-left duration-500 animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-start gap-x-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-500 text-white">
          <Bell className="h-5 w-5" />
        </div>

        <div className="flex-1 space-y-2">
          <p className="font-bold text-neutral-800">
            Want reminders so you never lose your streak?
          </p>
          <p className="text-sm text-neutral-600">
            {support === "ios-needs-install"
              ? "On iPhone, tap Share then Add to Home Screen first to enable push reminders."
              : "We'll send one quick nudge if you haven't finished your daily science lesson."}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {support === "supported" && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={loading}
                onClick={() => void enable()}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enable reminders
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={dismiss}>
              Not now
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
