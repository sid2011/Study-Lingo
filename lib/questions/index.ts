export { FillBlankHandler } from "./handlers/fill-blank.handler";
export { McqHandler } from "./handlers/mcq.handler";
export { NumericHandler } from "./handlers/numeric.handler";
export {
  createDefaultQuestionTypeRegistry,
  QuestionTypeRegistry,
} from "./question-type-registry";
export type {
  CheckAnswerResult,
  FillBlankAnswer,
  FillBlankPayload,
  FillBlankStudentView,
  McqAnswer,
  McqPayload,
  McqStudentView,
  NumericAnswer,
  NumericPayload,
  NumericStudentView,
  QuestionTypeHandler,
} from "./types";
