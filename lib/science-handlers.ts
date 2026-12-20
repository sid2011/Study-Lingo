import { FillBlankHandler, McqHandler, NumericHandler } from "@/lib/questions";

type AnyHandler = {
  checkAnswer(payload: unknown, answer: unknown): { isCorrect: boolean };
  toStudentView(payload: unknown): unknown;
};

const handlers: Record<string, AnyHandler> = {
  mcq: new McqHandler() as unknown as AnyHandler,
  fill_blank: new FillBlankHandler() as unknown as AnyHandler,
  numeric: new NumericHandler() as unknown as AnyHandler,
};

export const getHandler = (type: string): AnyHandler | undefined =>
  handlers[type];