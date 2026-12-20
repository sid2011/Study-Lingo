"use client";

import { useState, useTransition } from "react";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { submitScienceAnswer } from "@/actions/science-lesson";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
      <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center gap-y-6 px-6 text-center">
        <Image src="/finish.svg" alt="Finish" height={100} width={100} />
        <h1 className="text-lg font-bold text-neutral-700 lg:text-3xl">
          Topic complete!
        </h1>
        <p className="text-neutral-600">
          First-try correct: {firstTryCount} of {steps.length}
        </p>
        <Button
          size="lg"
          variant="secondary"
          onClick={() => router.push("/learn")}
        >
          Back to learn
        </Button>
      </div>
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
          setExplanation(res.explanation);
          setStatus(res.isCorrect ? "correct" : "wrong");

          if (res.isCorrect) {
            if (wrongCount === 0) setFirstTryCount((n) => n + 1);
          } else {
            setWrongCount((n) => n + 1);
          }
        })
        .catch(() => toast.error("Something went wrong. Please try again."));
    });
  };

  const percentage = (stepIndex / steps.length) * 100;

  if (phase === "theory") {
    return (
      <>
        <Header
          hearts={hearts}
          percentage={percentage}
          hasActiveSubscription={hasActiveSubscription}
        />

        <div className="flex-1">
          <div className="flex h-full items-center justify-center">
            <div className="flex w-full flex-col gap-y-6 px-6 lg:w-[600px] lg:px-0">
              <p className="text-sm font-bold uppercase text-neutral-400">
                Step {stepIndex + 1} of {steps.length}
              </p>
              <h1 className="text-lg font-bold text-neutral-700 lg:text-3xl">
                {step.title}
              </h1>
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
      <Header
        hearts={hearts}
        percentage={percentage}
        hasActiveSubscription={hasActiveSubscription}
      />
            {view.question && (
              <h2 className="text-lg font-bold text-neutral-700 lg:text-2xl">
                {view.question}
              </h2>
            )}
      <div className="flex-1">
        <div className="flex h-full items-center justify-center">
          <div className="flex w-full flex-col gap-y-6 px-6 lg:w-[600px] lg:px-0">
            <button
              type="button"
              onClick={() => setPhase("theory")}
              className="self-start text-sm font-bold uppercase text-sky-500 hover:underline"
            >
              Review theory
            </button>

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
              <div className="flex flex-col gap-y-4">
                <p className="text-lg font-bold text-neutral-700 lg:text-2xl">
                  {view.text_with_blank}
                </p>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={status !== "none" || pending}
                  placeholder="Type your answer"
                  className="rounded-xl border-2 p-3"
                />
              </div>
            )}

            {question.type === "numeric" && (
              <div className="flex items-center gap-x-3">
                <input
                  type="number"
                  step="any"
                  value={numberText}
                  onChange={(e) => setNumberText(e.target.value)}
                  disabled={status !== "none" || pending}
                  placeholder="Your answer"
                  className="w-full rounded-xl border-2 p-3"
                />
                <span className="font-bold text-neutral-600">{view.unit}</span>
              </div>
            )}

            {status !== "none" && explanation && (
              <div
                className={cn(
                  "rounded-xl border-2 p-4 text-sm lg:text-base",
                  status === "correct"
                    ? "border-green-300 bg-green-50 text-green-700"
                    : "border-rose-300 bg-rose-50 text-rose-700"
                )}
              >
                {explanation}
              </div>
            )}

            {status === "wrong" && wrongCount >= 3 && (
              <button
                type="button"
                onClick={goNext}
                className="self-start text-sm font-bold uppercase text-neutral-500 hover:underline"
              >
                Continue anyway
              </button>
            )}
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