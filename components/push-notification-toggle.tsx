"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { Bell, BellOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  getExistingPushSubscription,
  getPushSupportState,
  subscribeToPush,
  unsubscribeFromPush,
  type PushSupportState,
} from "@/lib/push-client";
import { cn } from "@/lib/utils";

type PushNotificationToggleProps = {
  variant?: "card" | "icon";
  className?: string;
};

const emptySubscribe = () => () => {};

function useClientSnapshot<T>(getClient: () => T, serverValue: T): T {
  return useSyncExternalStore(emptySubscribe, getClient, () => serverValue);
}

export const PushNotificationToggle = ({
  variant = "card",
  className,
}: PushNotificationToggleProps) => {
  const mounted = useClientSnapshot(() => true, false);
  const support = useClientSnapshot<PushSupportState>(
    getPushSupportState,
    "unsupported"
  );
  const initialDenied = useClientSnapshot(
    () =>
      getPushSupportState() === "supported" &&
      Notification.permission === "denied",
    false
  );

  const [subscribed, setSubscribed] = useState(false);
  const [deniedOverride, setDeniedOverride] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  const denied = deniedOverride ?? initialDenied;

  useEffect(() => {
    if (support !== "supported") return;

    let active = true;
    void getExistingPushSubscription().then((sub) => {
      if (active) setSubscribed(Boolean(sub));
    });

    return () => {
      active = false;
    };
  }, [support]);

  const handleToggle = async () => {
    if (loading) return;

    if (support === "ios-needs-install") {
      toast.info(
        "On iPhone, tap Share then Add to Home Screen first to enable push reminders."
      );
      return;
    }

    if (support === "unsupported") {
      toast.error("Push notifications are not supported in this browser.");
      return;
    }

    setLoading(true);
    try {
      if (subscribed) {
        const ok = await unsubscribeFromPush();
        if (ok) {
          setSubscribed(false);
          toast.success("Streak reminders turned off.");
        } else {
          toast.error("Could not disable reminders. Please try again.");
        }
        return;
      }

      const result = await subscribeToPush();
      if (result.ok) {
        setSubscribed(true);
        setDeniedOverride(false);
        toast.success("Streak reminders enabled! We'll keep you on track.");
      } else {
        if (result.reason === "denied") {
          setDeniedOverride(Notification.permission === "denied");
        }
        toast.error(result.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  if (variant === "icon") {
    if (support === "unsupported") return null;

    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => void handleToggle()}
        disabled={loading}
        aria-label={
          subscribed ? "Disable streak reminders" : "Enable streak reminders"
        }
        title={
          subscribed
            ? "Streak reminders are on"
            : support === "ios-needs-install"
              ? "Add to Home Screen to enable reminders"
              : denied
                ? "Notifications blocked in browser settings"
                : "Enable streak reminders"
        }
        className={cn(
          subscribed ? "text-green-600" : "text-neutral-400",
          className
        )}
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : subscribed ? (
          <Bell className="h-5 w-5 fill-green-100 stroke-2" />
        ) : (
          <BellOff className="h-5 w-5 stroke-2" />
        )}
      </Button>
    );
  }

  return (
    <div
      className={cn(
        "space-y-3 rounded-xl border-2 p-4",
        subscribed && "border-green-200 bg-green-50/50",
        className
      )}
    >
      <div className="flex items-start gap-x-3">
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
            subscribed
              ? "border-green-200 bg-green-100 text-green-600"
              : "border-neutral-200 bg-neutral-50 text-neutral-500"
          )}
        >
          {subscribed ? (
            <Bell className="h-5 w-5" />
          ) : (
            <BellOff className="h-5 w-5" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <h3 className="text-base font-bold text-neutral-700">
            Streak reminders
          </h3>
          <p className="text-xs text-muted-foreground">
            {support === "ios-needs-install"
              ? "On iPhone, tap Share → Add to Home Screen first to allow reminders."
              : support === "unsupported"
                ? "Not supported in this browser."
                : denied
                  ? "Blocked in your browser settings."
                  : subscribed
                    ? "Daily reminder active if you haven't practiced."
                    : "Get a quick nudge before your streak expires."}
          </p>
        </div>
      </div>

      {support !== "unsupported" && (
        <Button
          type="button"
          size="sm"
          variant={subscribed ? "default" : "secondary"}
          className="w-full"
          disabled={loading || (support === "supported" && denied)}
          onClick={() => void handleToggle()}
        >
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : subscribed ? (
            "Turn off reminders"
          ) : support === "ios-needs-install" ? (
            "How to enable on iPhone"
          ) : (
            "Enable reminders"
          )}
        </Button>
      )}
    </div>
  );
};
