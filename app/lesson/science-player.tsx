"use client";

import { useState, useTransition } from "react";

import Image from "next/image";
import { useRouter } from "next/navigation";
import Confetti from "react-confetti";
import { useAudio, useWindowSize } from "react-use";
import { toast } from "sonner";
import { ResultCard } from "./result-card";
import { ListenButton } from "./listen-button";

import { submitScienceAnswer } from "@/actions/science-lesson";
import { PostLessonPushPrompt } from "@/components/post-lesson-push-prompt";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useHeartsModal } from "@/store/use-hearts-modal";

import { Footer } from "./footer";
import { Header } from "./header";

type QuestionView = { id: number; type: string; view: unknown };

type PlayerStep = {
  id: number;
  title: string;
  theory: string;
  formula: string | null;
  primary: QuestionView | null;
  alternative: QuestionView | null;
  completed: boolean;
};

type SciencePlayerProps = {
  steps: PlayerStep[];
  hearts: number;
  hasActiveSubscription: boolean;
};

export const SciencePlayer = ({
  steps,
  hearts,
  hasActiveSubscription,
}: SciencePlayerProps) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { open: openHeartsModal } = useHeartsModal();
  const { width, height } = useWindowSize();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [correctAudio, _c, correctControls] = useAudio({ src: "/correct.wav" });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [incorrectAudio, _i, incorrectControls] = useAudio({
    src: "/incorrect.wav",
  });
  const [finishAudio] = useAudio({ src: "/finish.mp3", autoPlay: true });

  const [heartsLeft, setHeartsLeft] = useState(hearts);
  const [xp, setXp] = useState(0);
  const [newStreak, setNewStreak] = useState<number | null>(null);
  const [reward, setReward] = useState(0);

  const [stepIndex, setStepIndex] = useState(() => {
    const i = steps.findIndex((s) => !s.completed);
    return i === -1 ? 0 : i;
  });
  const [phase, setPhase] = useState<"theory" | "question" | "done">("theory");
  const [wrongCount, setWrongCount] = useState(0);
  const [firstTryCount, setFirstTryCount] = useState(0);
  const [status, setStatus] = useState<"none" | "wrong" | "correct">("none");
  const [explanation, setExplanation] = useState<string | null>(null);

  const [selectedIndex, setSelectedIndex] = useState<number>();
  const [text, setText] = useState("");
  const [numberText, setNumberText] = useState("");

  const step = steps[stepIndex];

  if (phase === "done" || !step) {
    return (
      <>
        {finishAudio}
        <Confetti
          recycle={false}
          numberOfPieces={500}
          tweenDuration={10_000}
          width={width}
          height={height}
        />
        <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center gap-y-4 px-6 text-center lg:gap-y-8">
          <Image src="/finish.svg" alt="Finish" height={100} width={100} />

          <h1 className="text-lg font-bold text-neutral-700 lg:text-3xl">
            Great job! <br /> You&apos;ve completed the topic.
          </h1>

          {newStreak !== null && (
            <div className="w-full rounded-2xl border-2 border-orange-300 bg-orange-50 p-5 duration-700 animate-in fade-in zoom-in">
              <div className="animate-bounce text-6xl" aria-hidden>
                🔥
              </div>
              <p className="text-4xl font-extrabold text-orange-500">
                {newStreak} day streak!
              </p>
              <p className="mt-1 font-bold text-orange-700">
                {newStreak === 1
                  ? "Your streak has started. Come back tomorrow!"
                  : "Boom! Your streak went up. Keep it going!"}
              </p>
              {reward > 0 && (
                <p className="mt-2 text-lg font-bold text-sky-600">
                  💎 +{reward} diamonds
                </p>
              )}
            </div>
          )}

          <p className="text-neutral-600">
            First-try correct: {firstTryCount} of {steps.length}
          </p>

          <div className="flex w-full items-center gap-x-4">
            <ResultCard variant="points" value={xp} />
            <ResultCard
              variant="hearts"
              value={hasActiveSubscription ? Infinity : heartsLeft}
            />
          </div>

          <PostLessonPushPrompt />
        </div>

        <footer className="h-[100px] border-t-2 lg:h-[140px]">
          <div className="mx-auto flex h-full max-w-[1140px] items-center justify-end px-6 lg:px-10">
            <Button
              size="lg"
              variant="secondary"
              onClick={() => router.push("/learn")}
            >
              Continue
            </Button>
          </div>
        </footer>
      </>
    );
  }

  const question =
    wrongCount % 2 === 1 && step.alternative ? step.alternative : step.primary!;

  const view = (question.view ?? {}) as {
    question?: string;
    options?: string[];
    text_with_blank?: string;
    unit?: string;
  };

  const title =
    question.type === "fill_blank"
      ? (view.text_with_blank ?? "")
      : (view.question ?? "");

  const hasAnswer =
    question.type === "mcq"
      ? selectedIndex !== undefined
      : question.type === "fill_blank"
        ? text.trim().length > 0
        : numberText.trim() !== "" && !Number.isNaN(Number(numberText));

  const buildAnswer = () =>
    question.type === "mcq"
      ? { selected_index: selectedIndex }
      : question.type === "fill_blank"
        ? { text }
        : { value: Number(numberText) };

  const resetAnswer = () => {
    setSelectedIndex(undefined);
    setText("");
    setNumberText("");
    setExplanation(null);
    setStatus("none");
  };

  const goNext = () => {
    resetAnswer();
    setWrongCount(0);

    if (stepIndex + 1 >= steps.length) {
      setPhase("done");
      return;
    }

    setStepIndex((i) => i + 1);
    setPhase("theory");
  };

  const onContinue = () => {
    if (status === "correct") return goNext();

    if (status === "wrong") return resetAnswer();

    if (!hasAnswer || pending) return;

    startTransition(() => {
      submitScienceAnswer(question.id, buildAnswer())
        .then((res) => {
          if (res.error === "hearts") {
            openHeartsModal();
            return;
          }

          setExplanation(res.explanation);
          setHeartsLeft(res.hearts);
          setXp((n) => n + res.pointsEarned);
          if (res.newStreak) setNewStreak(res.newStreak);
          if (res.diamondsEarned) setReward(res.diamondsEarned);

          if (res.isCorrect) {
            void correctControls.play();
            setStatus("correct");
            if (wrongCount === 0) setFirstTryCount((n) => n + 1);
          } else {
            void incorrectControls.play();
            setStatus("wrong");
            setWrongCount((n) => n + 1);
          }
        })
        .catch(() => toast.error("Something went wrong. Please try again."));
    });
  };

  const percentage =
    ((stepIndex + (status === "correct" ? 1 : 0)) / steps.length) * 100;

  if (phase === "theory") {
    return (
      <>
        <Header
          hearts={heartsLeft}
          percentage={percentage}
          hasActiveSubscription={hasActiveSubscription}
        />

        <div className="flex-1">
          <div className="flex h-full items-center justify-center">
            <div className="flex w-full flex-col gap-y-6 px-6 lg:w-[600px] lg:px-0">
              <p className="text-center text-sm font-bold uppercase text-neutral-400 lg:text-start">
                Step {stepIndex + 1} of {steps.length}
              </p>
              <h1 className="text-center text-lg font-bold text-neutral-700 lg:text-start lg:text-3xl">
                {step.title}
              </h1>
              <ListenButton text={`${step.title}. ${step.theory}`} />
              <div className="whitespace-pre-wrap text-neutral-700 lg:text-lg">
                {step.theory}
              </div>
              {step.formula && (
                <div className="rounded-xl border-2 p-3 font-mono text-neutral-700">
                  {step.formula}
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="h-[100px] border-t-2 lg:h-[140px]">
          <div className="mx-auto flex h-full max-w-[1140px] items-center justify-end px-6 lg:px-10">
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setPhase("question")}
            >
              I understood
            </Button>
          </div>
        </footer>
      </>
    );
  }

  return (
    <>
      {correctAudio}
      {incorrectAudio}

      <Header
        hearts={heartsLeft}
        percentage={percentage}
        hasActiveSubscription={hasActiveSubscription}
      />

      <div className="flex-1">
        <div className="flex h-full items-center justify-center">
          <div className="flex w-full flex-col gap-y-8 px-6 lg:min-h-[350px] lg:w-[600px] lg:px-0">
            <h1 className="text-center text-lg font-bold text-neutral-700 lg:text-start lg:text-3xl">
              {title}
            </h1>
             <ListenButton text={title} />
            <div>
              {question.type === "mcq" && (
                <div className="grid gap-2">
                  {(view.options ?? []).map((option, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={status !== "none" || pending}
                      onClick={() => setSelectedIndex(i)}
                      className={cn(
                        "rounded-xl border-2 border-b-4 p-4 text-left text-neutral-600 hover:bg-black/5",
                        selectedIndex === i &&
                          "border-sky-300 bg-sky-100 text-sky-500",
                        selectedIndex === i &&
                          status === "correct" &&
                          "border-green-300 bg-green-100 text-green-500",
                        selectedIndex === i &&
                          status === "wrong" &&
                          "border-rose-300 bg-rose-100 text-rose-500"
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}

              {question.type === "fill_blank" && (
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={status !== "none" || pending}
                  placeholder="Type your answer"
                  className="w-full rounded-xl border-2 p-3"
                />
              )}

              {question.type === "numeric" && (
                <div className="flex items-center gap-x-3">
                  <input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={numberText}
                    onChange={(e) => setNumberText(e.target.value)}
                    disabled={status !== "none" || pending}
                    placeholder="Your answer"
                    className="w-full rounded-xl border-2 p-3"
                  />
                  <span className="font-bold text-neutral-600">
                    {view.unit}
                  </span>
                </div>
              )}
            </div>

            {status !== "none" && explanation && (
              <div
                className={cn(
                  "whitespace-pre-wrap rounded-xl border-2 p-4 text-sm lg:text-base",
                  status === "correct"
                    ? "border-green-300 bg-green-50 text-green-700"
                    : "border-rose-300 bg-rose-50 text-rose-700"
                )}
              >
                {explanation}
              </div>
            )}

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPhase("theory")}
                className="text-sm font-bold uppercase text-sky-500 hover:underline"
              >
                Review theory
              </button>

              {status === "wrong" && wrongCount >= 3 && (
                <button
                  type="button"
                  onClick={goNext}
                  className="text-sm font-bold uppercase text-neutral-500 hover:underline"
                >
                  Continue anyway
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Footer
        disabled={pending || (status === "none" && !hasAnswer)}
        status={status}
        onCheck={onContinue}
      />
    </>
  );
};
