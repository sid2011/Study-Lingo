export type GenerationLanguage = "en" | "ml";

export type QuestionType = "mcq" | "fill_blank" | "numeric";
export type QuestionDifficulty = "easy" | "medium";

export interface NormalizedQuestion {
  type: QuestionType;
  payload: Record<string, unknown>;
  explanation: string;
  difficulty: QuestionDifficulty;
}

export interface NormalizedStep {
  title: string;
  theory_markdown: string;
  spoken_text: string;
  formula: string | null;
  primary_question: NormalizedQuestion;
  alternative_question: NormalizedQuestion | null;
}

export interface NormalizedGeneratedTopic {
  topic_title: string;
  steps: NormalizedStep[];
}

export type GenerateTopicResult =
  | {
      ok: true;
      data: NormalizedGeneratedTopic;
      attempts: number;
    }
  | {
      ok: false;
      errors: string[];
      attempts: number;
    };

export interface GenerateTopicInput {
  topicTitle: string;
  topicText: string;
  language: GenerationLanguage;
  syllabusLabel: string;
  subject: string;
}

export interface GeminiGenerateRequest {
  prompt: string;
  responseSchema: Record<string, unknown>;
}

export interface GeminiClient {
  generateJson(request: GeminiGenerateRequest): Promise<string>;
}

export interface TopicChunk {
  title: string;
  text: string;
}
