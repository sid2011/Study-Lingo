export interface CheckAnswerResult {
  isCorrect: boolean;
}

export interface QuestionTypeHandler<
  TPayload = unknown,
  TStudentView = unknown,
  TAnswer = unknown,
> {
  readonly type: string;
  validatePayload(payload: unknown): TPayload;
  toStudentView(payload: unknown): TStudentView;
  checkAnswer(payload: unknown, answer: unknown): CheckAnswerResult;
}

export interface McqPayload {
  options: string[];
  correct_index: number;
    question?: string;
}

export interface McqStudentView {
  options: string[];
    question?: string;
}

export interface McqAnswer {
  selected_index: number;
}

export interface FillBlankPayload {
  text_with_blank: string;
  accepted_answers: string[];
  case_sensitive: boolean;
}

export interface FillBlankStudentView {
  text_with_blank: string;
    question?: string;
}

export interface FillBlankAnswer {
  text: string;
}

export interface NumericPayload {
  value: number;
  unit: string;
  tolerance: number;
  formula_used: string;
    question?: string;
}

export interface NumericStudentView {
  unit: string;
}

export interface NumericAnswer {
  value: number;
}

export function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
