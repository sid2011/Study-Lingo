import {
  isPlainObject,
  type CheckAnswerResult,
  type FillBlankAnswer,
  type FillBlankPayload,
  type FillBlankStudentView,
  type QuestionTypeHandler,
} from "../types";

function normalizeText(value: string, caseSensitive: boolean): string {
  const collapsed = value.trim().replace(/\s+/g, " ");
  return caseSensitive ? collapsed : collapsed.toLowerCase();
}

export class FillBlankHandler
  implements
    QuestionTypeHandler<FillBlankPayload, FillBlankStudentView, FillBlankAnswer>
{
  readonly type = "fill_blank";

  validatePayload(payload: unknown): FillBlankPayload {
    if (!isPlainObject(payload)) {
      throw new Error("fill_blank payload must be a plain object.");
    }

    const { text_with_blank, accepted_answers, case_sensitive } = payload;

    if (
      typeof text_with_blank !== "string" ||
      text_with_blank.trim().length === 0
    ) {
      throw new Error(
        "fill_blank payload must have a non-empty text_with_blank string."
      );
    }

    if (!Array.isArray(accepted_answers) || accepted_answers.length === 0) {
      throw new Error(
        "fill_blank payload must have a non-empty accepted_answers array."
      );
    }

    for (const accepted of accepted_answers) {
      if (typeof accepted !== "string" || accepted.trim().length === 0) {
        throw new Error(
          "fill_blank accepted_answers must contain only non-empty strings."
        );
      }
    }

    if (typeof case_sensitive !== "boolean") {
      throw new Error("fill_blank payload must specify boolean case_sensitive.");
    }

    return {
      text_with_blank,
      accepted_answers: [...accepted_answers],
      case_sensitive,
    };
  }

  toStudentView(payload: unknown): FillBlankStudentView {
    const validated = this.validatePayload(payload);
    return {
      text_with_blank: validated.text_with_blank,
    };
  }

  checkAnswer(payload: unknown, answer: unknown): CheckAnswerResult {
    const validated = this.validatePayload(payload);

    if (!isPlainObject(answer) || typeof answer.text !== "string") {
      return { isCorrect: false };
    }

    const normalizedAnswer = normalizeText(
      answer.text,
      validated.case_sensitive
    );

    const isCorrect = validated.accepted_answers.some(
      (accepted) =>
        normalizeText(accepted, validated.case_sensitive) === normalizedAnswer
    );

    return { isCorrect };
  }
}
