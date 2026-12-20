import {
  isPlainObject,
  type CheckAnswerResult,
  type NumericAnswer,
  type NumericPayload,
  type NumericStudentView,
  type QuestionTypeHandler,
} from "../types";

export class NumericHandler
  implements
    QuestionTypeHandler<NumericPayload, NumericStudentView, NumericAnswer>
{
  readonly type = "numeric";

  validatePayload(payload: unknown): NumericPayload {
    if (!isPlainObject(payload)) {
      throw new Error("numeric payload must be a plain object.");
    }

    const { value, unit, tolerance, formula_used, question } = payload;

    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error("numeric payload value must be a finite number.");
    }

    if (typeof unit !== "string") {
      throw new Error("numeric payload unit must be a string.");
    }

    if (
      typeof tolerance !== "number" ||
      !Number.isFinite(tolerance) ||
      tolerance < 0
    ) {
      throw new Error(
        "numeric payload tolerance must be a finite non-negative number."
      );
    }

    if (typeof formula_used !== "string" || formula_used.trim().length === 0) {
      throw new Error(
        "numeric payload formula_used must be a non-empty string."
      );
    }

    if (question !== undefined && typeof question !== "string") {
      throw new Error("numeric question must be a string when provided.");
    }

    return {
      ...(question ? { question } : {}),
      value,
      unit,
      tolerance,
      formula_used,
    };
  }

  toStudentView(payload: unknown): NumericStudentView {
    const validated = this.validatePayload(payload);
    return {
      ...(validated.question ? { question: validated.question } : {}),
      unit: validated.unit,
    };
  }

  checkAnswer(payload: unknown, answer: unknown): CheckAnswerResult {
    const validated = this.validatePayload(payload);

    if (!isPlainObject(answer)) {
      return { isCorrect: false };
    }

    const { value } = answer;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return { isCorrect: false };
    }

    return {
      isCorrect: Math.abs(value - validated.value) <= validated.tolerance,
    };
  }
}