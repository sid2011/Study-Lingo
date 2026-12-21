"use client";

import { useEffect, useState } from "react";

import Image from "next/image";

import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<void> };

const KEY = "install-prompt-closed";

export const InstallPrompt = () => {
  const [event, setEvent] = useState<InstallEvent>();
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {}

    // Already opened as an installed app.
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    // iPhone has no install button, so show the steps instead.
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => setEvent(undefined);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const close = () => {
    setEvent(undefined);
    setIsIos(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };

  const install = async () => {
    await event?.prompt();
    setEvent(undefined);
  };

  if (!event && !isIos) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center gap-x-3 rounded-2xl border-2 border-b-4 bg-white p-4 shadow-lg">
      <Image src="/mascot.svg" alt="" height={44} width={44} />

      <div className="flex-1">
        <p className="font-bold text-neutral-700">Install Study Lingo</p>
        <p className="text-sm text-neutral-500">
          {event
            ? "Open it like an app from your home screen."
            : "In Safari, tap Share, then Add to Home Screen."}
        </p>
      </div>

      {event && (
        <Button size="sm" variant="secondary" onClick={() => void install()}>
          Install
        </Button>
      )}

      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className="p-1 text-neutral-400"
      >
        ✕
      </button>
    </div>
  );
};
