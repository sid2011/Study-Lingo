import {
  isPlainObject,
  type CheckAnswerResult,
  type McqAnswer,
  type McqPayload,
  type McqStudentView,
  type QuestionTypeHandler,
} from "../types";

export class McqHandler
  implements QuestionTypeHandler<McqPayload, McqStudentView, McqAnswer>
{
  readonly type = "mcq";

  validatePayload(payload: unknown): McqPayload {
    if (!isPlainObject(payload)) {
      throw new Error("MCQ payload must be a plain object.");
    }

    const { options, correct_index, question } = payload;

    if (!Array.isArray(options) || options.length === 0) {
      throw new Error("MCQ payload must have a non-empty options array.");
    }

    for (const option of options) {
      if (typeof option !== "string" || option.trim().length === 0) {
        throw new Error("MCQ options must be non-empty strings.");
      }
    }

    if (
      typeof correct_index !== "number" ||
      !Number.isInteger(correct_index) ||
      correct_index < 0 ||
      correct_index >= options.length
    ) {
      throw new Error(
        `MCQ correct_index must be an integer between 0 and ${options.length - 1}.`
      );
    }

    if (question !== undefined && typeof question !== "string") {
      throw new Error("MCQ question must be a string when provided.");
    }

    return {
      ...(question ? { question } : {}),
      options: [...options],
      correct_index,
    };
  }

  toStudentView(payload: unknown): McqStudentView {
    const validated = this.validatePayload(payload);
    return {
      ...(validated.question ? { question: validated.question } : {}),
      options: [...validated.options],
    };
  }

  checkAnswer(payload: unknown, answer: unknown): CheckAnswerResult {
    const validated = this.validatePayload(payload);

    if (!isPlainObject(answer)) {
      return { isCorrect: false };
    }

    const { selected_index } = answer;
    if (
      typeof selected_index !== "number" ||
      !Number.isInteger(selected_index)
    ) {
      return { isCorrect: false };
    }

    return {
      isCorrect: selected_index === validated.correct_index,
    };
  }
}