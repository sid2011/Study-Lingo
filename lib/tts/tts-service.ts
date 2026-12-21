export const SPEEDS: readonly number[] = [0.8, 1, 1.2];

const SPEED_KEY = "tts-speed";
const PREFERRED_LANGS = ["en-in", "en-gb", "en-us"];

let token = 0;

const synth = (): SpeechSynthesis | null =>
  typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : null;

export const isSupported = () => synth() !== null;

export const getSpeed = (): number => {
  try {
    const value = Number(window.localStorage.getItem(SPEED_KEY));

    return SPEEDS.includes(value) ? value : 1;
  } catch {
    return 1;
  }
};

export const setSpeed = (value: number) => {
  try {
    window.localStorage.setItem(SPEED_KEY, String(value));
  } catch {
    // storage can be unavailable; the speed is simply not remembered
  }
};

const pickVoice = (): SpeechSynthesisVoice | null => {
  const s = synth();

  if (!s) return null;

  const voices = s.getVoices();
  const lang = (v: SpeechSynthesisVoice) =>
    v.lang.replace("_", "-").toLowerCase();

  for (const preferred of PREFERRED_LANGS) {
    const match = voices.find((v) => lang(v) === preferred);

    if (match) return match;
  }

  return voices.find((v) => lang(v).startsWith("en")) ?? null;
};

export const hasVoice = () => pickVoice() !== null;

export const speak = (text: string, onEnd?: () => void) => {
  const s = synth();

  if (!s) return;

  token += 1;
  const mine = token;

  s.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();

  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = "en-US";
  }

  utterance.rate = getSpeed();

  const done = () => {
    if (mine === token) onEnd?.();
  };

  utterance.onend = done;
  utterance.onerror = done;

  s.speak(utterance);
};

export const pause = () => synth()?.pause();

export const resume = () => synth()?.resume();

export const stop = () => {
  token += 1;
  synth()?.cancel();
};

export const onVoicesChanged = (callback: () => void) => {
  const s = synth();

  if (!s) return () => {};

  s.addEventListener("voiceschanged", callback);

  return () => s.removeEventListener("voiceschanged", callback);
};