"use client";

import { useEffect, useState } from "react";

import { Pause, Play, Square, Volume2 } from "lucide-react";

import { toSpeech } from "@/lib/tts/speech-text";
import {
  SPEEDS,
  getSpeed,
  hasVoice,
  isSupported,
  onVoicesChanged,
  pause,
  resume,
  setSpeed,
  speak,
  stop,
} from "@/lib/tts/tts-service";

type ListenButtonProps = {
  text: string;
};

const buttonClass =
  "flex items-center gap-x-2 rounded-xl border-2 border-b-4 px-3 py-2 text-sm font-bold uppercase text-sky-500 hover:bg-black/5 active:border-b-2";

export const ListenButton = ({ text }: ListenButtonProps) => {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [speed, setSpeedValue] = useState<number>(1);

  useEffect(() => {
    const check = () => setAvailable(isSupported() && hasVoice());

    check();
    setSpeedValue(getSpeed());

    const off = onVoicesChanged(check);

    return () => {
      off();
      stop();
    };
  }, []);

  if (!available || !text.trim()) return null;

  const onListen = () => {
    setState("playing");
    speak(toSpeech(text), () => setState("idle"));
  };

  const onPause = () => {
    pause();
    setState("paused");
  };

  const onResume = () => {
    resume();
    setState("playing");
  };

  const onStop = () => {
    stop();
    setState("idle");
  };

  const onSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];

    setSpeed(next);
    setSpeedValue(next);
  };

  return (
    <div className="flex items-center gap-x-2">
      {state === "idle" && (
        <button type="button" onClick={onListen} className={buttonClass}>
          <Volume2 className="h-5 w-5" />
          Listen
        </button>
      )}

      {state === "playing" && (
        <button
          type="button"
          onClick={onPause}
          aria-label="Pause"
          className={buttonClass}
        >
          <Pause className="h-5 w-5" />
        </button>
      )}

      {state === "paused" && (
        <button
          type="button"
          onClick={onResume}
          aria-label="Resume"
          className={buttonClass}
        >
          <Play className="h-5 w-5" />
        </button>
      )}

      {state !== "idle" && (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop"
          className={buttonClass}
        >
          <Square className="h-5 w-5" />
        </button>
      )}

      <button
        type="button"
        onClick={onSpeed}
        aria-label="Change speed"
        className={buttonClass}
      >
        {speed}x
      </button>
    </div>
  );
};