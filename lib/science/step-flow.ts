export const MAX_WRONG_TRIES = 3;

export type StepFlowPhase =
  | "theory"
  | "question"
  | "correct"
  | "wrong"
  | "summary";

export type CheckNextAction = "next" | "try_again" | "continue_anyway";

export type StepFlowEvent =
  | { type: "UNDERSTOOD" }
  | { type: "CHECK"; isCorrect: boolean }
  | { type: "REVIEW_THEORY" }
  | { type: "CLOSE_THEORY_REVIEW" }
  | { type: "TRY_AGAIN" }
  | { type: "CONTINUE_ANYWAY" }
  | { type: "NEXT" };

export interface StepFlowState {
  stepIndex: number;
  totalSteps: number;
  phase: StepFlowPhase;
  wrongTriesOnStep: number;
  usingAlternative: boolean;
  showingTheoryReview: boolean;
  firstTryResults: Array<boolean | null>;
  reviewedStepIndexes: number[];
}

export function createInitialStepFlowState(
  totalSteps: number,
  firstUnfinishedIndex: number
): StepFlowState {
  const safeTotal = Math.max(0, totalSteps);
  const firstTryResults = Array.from({ length: safeTotal }, () => null);

  if (safeTotal === 0 || firstUnfinishedIndex >= safeTotal) {
    return {
      stepIndex: Math.max(0, safeTotal - 1),
      totalSteps: safeTotal,
      phase: "summary",
      wrongTriesOnStep: 0,
      usingAlternative: false,
      showingTheoryReview: false,
      firstTryResults: firstTryResults.map(() => true),
      reviewedStepIndexes: [],
    };
  }

  return {
    stepIndex: Math.max(0, firstUnfinishedIndex),
    totalSteps: safeTotal,
    phase: "theory",
    wrongTriesOnStep: 0,
    usingAlternative: false,
    showingTheoryReview: false,
    firstTryResults,
    reviewedStepIndexes: [],
  };
}

export function canContinueAnyway(wrongTries: number): boolean {
  return wrongTries >= MAX_WRONG_TRIES;
}

export function buildCheckResponse(isCorrect: boolean, wrongTriesIncludingThis: number): {
  isCorrect: boolean;
  canContinueAnyway: boolean;
  nextAction: CheckNextAction;
} {
  if (isCorrect) {
    return {
      isCorrect: true,
      canContinueAnyway: false,
      nextAction: "next",
    };
  }

  const allowContinue = canContinueAnyway(wrongTriesIncludingThis);
  return {
    isCorrect: false,
    canContinueAnyway: allowContinue,
    nextAction: allowContinue ? "continue_anyway" : "try_again",
  };
}

function markReviewed(state: StepFlowState): number[] {
  if (state.reviewedStepIndexes.includes(state.stepIndex)) {
    return state.reviewedStepIndexes;
  }
  return [...state.reviewedStepIndexes, state.stepIndex];
}

function recordFirstTry(state: StepFlowState, isCorrect: boolean): Array<boolean | null> {
  const next = [...state.firstTryResults];
  if (next[state.stepIndex] === null) {
    next[state.stepIndex] = isCorrect;
  }
  return next;
}

function advanceAfterStep(state: StepFlowState): StepFlowState {
  const nextIndex = state.stepIndex + 1;
  if (nextIndex >= state.totalSteps) {
    return {
      ...state,
      phase: "summary",
      showingTheoryReview: false,
      usingAlternative: false,
      wrongTriesOnStep: 0,
    };
  }

  return {
    ...state,
    stepIndex: nextIndex,
    phase: "theory",
    wrongTriesOnStep: 0,
    usingAlternative: false,
    showingTheoryReview: false,
  };
}

export function applyStepFlowEvent(
  state: StepFlowState,
  event: StepFlowEvent,
  options: { hasAlternative: boolean }
): StepFlowState {
  if (state.phase === "summary") {
    return state;
  }

  switch (event.type) {
    case "UNDERSTOOD": {
      if (state.phase !== "theory" && !state.showingTheoryReview) {
        return state;
      }
      return {
        ...state,
        phase: state.phase === "theory" ? "question" : state.phase,
        showingTheoryReview: false,
      };
    }
    case "REVIEW_THEORY": {
      if (state.phase === "theory") return state;
      return {
        ...state,
        showingTheoryReview: true,
        reviewedStepIndexes: markReviewed(state),
      };
    }
    case "CLOSE_THEORY_REVIEW": {
      return {
        ...state,
        showingTheoryReview: false,
      };
    }
    case "CHECK": {
      if (state.phase !== "question" || state.showingTheoryReview) {
        return state;
      }
      if (event.isCorrect) {
        return {
          ...state,
          phase: "correct",
          firstTryResults: recordFirstTry(state, true),
          showingTheoryReview: false,
        };
      }
      return {
        ...state,
        phase: "wrong",
        wrongTriesOnStep: state.wrongTriesOnStep + 1,
        firstTryResults: recordFirstTry(state, false),
        showingTheoryReview: false,
      };
    }
    case "TRY_AGAIN": {
      if (state.phase !== "wrong") return state;
      return {
        ...state,
        phase: "question",
        usingAlternative: options.hasAlternative,
        showingTheoryReview: false,
      };
    }
    case "CONTINUE_ANYWAY": {
      if (state.phase !== "wrong" || !canContinueAnyway(state.wrongTriesOnStep)) {
        return state;
      }
      return advanceAfterStep({
        ...state,
        firstTryResults: recordFirstTry(state, false),
        reviewedStepIndexes: markReviewed(state),
      });
    }
    case "NEXT": {
      if (state.phase !== "correct") return state;
      return advanceAfterStep(state);
    }
    default:
      return state;
  }
}

export function getSummaryStats(state: StepFlowState): {
  completedSteps: number;
  firstTryCorrectCount: number;
  firstTryAccuracy: number;
  stepsNeedingReview: number[];
} {
  const completedSteps = state.totalSteps;
  const firstTryCorrectCount = state.firstTryResults.filter(
    (result) => result === true
  ).length;
  const reviewed = new Set(state.reviewedStepIndexes);
  state.firstTryResults.forEach((result, index) => {
    if (result === false) reviewed.add(index);
  });
  const stepsNeedingReview = [...reviewed].sort((a, b) => a - b);
  const firstTryAccuracy =
    completedSteps === 0 ? 0 : firstTryCorrectCount / completedSteps;

  return {
    completedSteps,
    firstTryCorrectCount,
    firstTryAccuracy,
    stepsNeedingReview,
  };
}
