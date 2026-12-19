export {
  createGeminiClientFromEnv,
  getGeminiConfigFromEnv,
  type GeminiEnvConfig,
} from "./gemini-client";
export {
  generateTopic,
  type GenerateTopicDependencies,
} from "./generate-topic";
export { buildRetryPrompt, buildTopicPrompt } from "./prompt";
export {
  GEMINI_TOPIC_RESPONSE_SCHEMA,
  MAX_MCQ_OPTIONS,
  MAX_SPOKEN_WORDS,
  MAX_STEPS_PER_TOPIC,
  MIN_MCQ_OPTIONS,
  MIN_STEPS_PER_TOPIC,
  rawGeneratedTopicSchema,
  rawQuestionSchema,
  rawStepSchema,
  validateGeneratedTopic,
  type ValidationResult,
} from "./schema";
export { splitChapterText, type SplitChapterOptions } from "./splitter";
export type {
  GeminiClient,
  GeminiGenerateRequest,
  GenerateTopicInput,
  GenerateTopicResult,
  GenerationLanguage,
  NormalizedGeneratedTopic,
  NormalizedQuestion,
  NormalizedStep,
  QuestionDifficulty,
  QuestionType,
  TopicChunk,
} from "./types";
