import { Type } from "@google/genai";
import { z } from "zod";

import {
  createDefaultQuestionTypeRegistry,
  type QuestionTypeRegistry,
} from "../questions";
import type {
  NormalizedGeneratedTopic,
  NormalizedQuestion,
  NormalizedStep,
  QuestionType,
} from "./types";

export const MIN_STEPS_PER_TOPIC = 3;
export const MAX_STEPS_PER_TOPIC = 7;
export const MAX_SPOKEN_WORDS = 120;
export const MIN_MCQ_OPTIONS = 3;
export const MAX_MCQ_OPTIONS = 4;

// Flat Gemini structured-output schema (avoids oneOf/discriminatedUnion issues in Gemini JSON schema).
export const rawQuestionSchema = z.object({
  type: z.string().min(1),
  explanation: z.string().min(1),
  question: z.string().nullable().optional(),
  difficulty: z.enum(["easy", "medium"]),
  // mcq fields
  options: z.array(z.string()).nullable().optional(),
  correct_index: z.number().int().nullable().optional(),
  // fill_blank fields
  text_with_blank: z.string().nullable().optional(),
  accepted_answers: z.array(z.string()).nullable().optional(),
  case_sensitive: z.boolean().nullable().optional(),
  // numeric fields
  value: z.number().nullable().optional(),
  unit: z.string().nullable().optional(),
  tolerance: z.number().nullable().optional(),
  formula_used: z.string().nullable().optional(),
});

export const rawStepSchema = z.object({
  title: z.string().min(1),
  theory_markdown: z.string(),
  spoken_text: z.string(),
  formula: z.string().nullable().optional(),
  primary_question: rawQuestionSchema,
  alternative_question: rawQuestionSchema.nullable().optional(),
});

export const rawGeneratedTopicSchema = z.object({
  topic_title: z.string().min(1),
  steps: z.array(rawStepSchema),
});

export type RawQuestion = z.infer<typeof rawQuestionSchema>;
export type RawGeneratedTopic = z.infer<typeof rawGeneratedTopicSchema>;

const geminiQuestionResponseSchema = {
  type: Type.OBJECT,
  properties: {
    type: {
      type: Type.STRING,
      enum: ["mcq", "fill_blank", "numeric"],
      description: "Question type.",
    },question: {
      type: Type.STRING,
      nullable: true,
      description:
        "mcq and numeric only: the full question text shown to the student, including every number needed to answer.",
    },
    explanation: {
      type: Type.STRING,
      description:
        "Clear explanation. For numeric questions, include step-by-step working with the formula.",
    },
    difficulty: {
      type: Type.STRING,
      enum: ["easy", "medium"],
    },
    options: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      nullable: true,
      description: "MCQ only: 3 to 4 answer options.",
    },
    correct_index: {
      type: Type.INTEGER,
      nullable: true,
      description: "MCQ only: 0-based index of the correct option.",
    },
    text_with_blank: {
      type: Type.STRING,
      nullable: true,
      description: "fill_blank only: prompt text containing ____.",
    },
    accepted_answers: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      nullable: true,
      description: "fill_blank only: accepted answers.",
    },
    case_sensitive: {
      type: Type.BOOLEAN,
      nullable: true,
      description: "fill_blank only: whether matching is case sensitive.",
    },
    value: {
      type: Type.NUMBER,
      nullable: true,
      description: "numeric only: exact numeric answer.",
    },
    unit: {
      type: Type.STRING,
      nullable: true,
      description: "numeric only: SI unit string.",
    },
    tolerance: {
      type: Type.NUMBER,
      nullable: true,
      description: "numeric only: non-negative accepted tolerance.",
    },
    formula_used: {
      type: Type.STRING,
      nullable: true,
      description: "numeric only: formula used to solve the problem.",
    },
  },
  required: ["type", "explanation", "difficulty"],
};

export const GEMINI_TOPIC_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    topic_title: {
      type: Type.STRING,
      description: "Concise topic title.",
    },
    steps: {
      type: Type.ARRAY,
      description: "Between 3 and 7 short micro-lesson steps.",
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          theory_markdown: {
            type: Type.STRING,
            description: "Short theory card in simple original phrasing.",
          },
          spoken_text: {
            type: Type.STRING,
            description:
              "Natural spoken version (~120 words max), no markdown/symbols, formulas written in words.",
          },
          formula: {
            type: Type.STRING,
            nullable: true,
            description: "Plain-text formula if applicable, otherwise null.",
          },
          primary_question: geminiQuestionResponseSchema,
          alternative_question: {
            ...geminiQuestionResponseSchema,
            nullable: true,
          },
        },
        required: [
          "title",
          "theory_markdown",
          "spoken_text",
          "primary_question",
        ],
      },
    },
  },
  required: ["topic_title", "steps"],
};

const MARKDOWN_IN_SPOKEN_REGEX = /[#*`_|[\]<>~]/;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function hasStepByStepWorking(explanation: string): boolean {
  const trimmed = explanation.trim();
  if (!trimmed) return false;
  const hasStepsPattern = /step\s*1|step\s*2/i.test(trimmed);
  const hasEquationAndLines =
    trimmed.includes("=") &&
    (trimmed.includes("\n") || trimmed.includes(";") || trimmed.includes("->"));
  const hasMultipleEquations = (trimmed.match(/=/g) ?? []).length >= 2;
  return hasStepsPattern || hasEquationAndLines || hasMultipleEquations;
}

function mapRawQuestionToPayload(raw: RawQuestion): Record<string, unknown> {
  switch (raw.type) {
    case "mcq":
      return {
        question: raw.question,
        options: raw.options,
        correct_index: raw.correct_index,
      };
    case "fill_blank":
      return {
        text_with_blank: raw.text_with_blank,
        accepted_answers: raw.accepted_answers,
        case_sensitive: raw.case_sensitive,
      };
    case "numeric":
      return {
        question: raw.question,
        value: raw.value,
        unit: raw.unit,
        tolerance: raw.tolerance,
        formula_used: raw.formula_used,
      };
    default:
      return {};
  }
}
export type ValidationResult =
  | { ok: true; data: NormalizedGeneratedTopic }
  | { ok: false; errors: string[] };

export function validateGeneratedTopic(
  input: unknown,
  registry: QuestionTypeRegistry = createDefaultQuestionTypeRegistry()
): ValidationResult {
  const parsed = rawGeneratedTopicSchema.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "root"}: ${issue.message}`
    );
    return { ok: false, errors };
  }

  const rawTopic = parsed.data;
  const errors: string[] = [];

  if (
    rawTopic.steps.length < MIN_STEPS_PER_TOPIC ||
    rawTopic.steps.length > MAX_STEPS_PER_TOPIC
  ) {
    errors.push(
      `steps must contain between ${MIN_STEPS_PER_TOPIC} and ${MAX_STEPS_PER_TOPIC} items (got ${rawTopic.steps.length}).`
    );
  }

  const normalizedSteps: NormalizedStep[] = [];

  for (let i = 0; i < rawTopic.steps.length; i += 1) {
    const step = rawTopic.steps[i];
    const prefix = `steps[${i}]`;

    if (step.theory_markdown.trim().length === 0) {
      errors.push(`${prefix}.theory_markdown must not be empty.`);
    }

    const spokenTrimmed = step.spoken_text.trim();
    if (spokenTrimmed.length === 0) {
      errors.push(`${prefix}.spoken_text must not be empty.`);
    } else {
      if (MARKDOWN_IN_SPOKEN_REGEX.test(spokenTrimmed)) {
        errors.push(
          `${prefix}.spoken_text must not contain markdown symbols.`
        );
      }

      const wordCount = countWords(spokenTrimmed);
      if (wordCount > MAX_SPOKEN_WORDS) {
        errors.push(
          `${prefix}.spoken_text must be ${MAX_SPOKEN_WORDS} words or fewer (got ${wordCount}).`
        );
      }
    }

    const validateQuestion = (
      rawQuestion: RawQuestion,
      label: string
    ): NormalizedQuestion | null => {
      if (!registry.has(rawQuestion.type)) {
        errors.push(
          `${prefix}.${label}: unknown question type "${rawQuestion.type}".`
        );
        return null;
      }

      const candidatePayload = mapRawQuestionToPayload(rawQuestion);
      let validatedPayload: Record<string, unknown>;
      try {
        validatedPayload = registry.validatePayload(
          rawQuestion.type,
          candidatePayload
        ) as Record<string, unknown>;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`${prefix}.${label}: ${message}`);
        return null;
      }
            if (rawQuestion.type === "mcq" || rawQuestion.type === "numeric") {
        const q = validatedPayload.question;
        if (typeof q !== "string" || q.trim().length === 0) {
          errors.push(
            `${prefix}.${label}: ${rawQuestion.type} question must include a non-empty "question" text.`
          );
        }
      }
      if (rawQuestion.type === "mcq") {
        const options = validatedPayload.options as string[];
        if (
          options.length < MIN_MCQ_OPTIONS ||
          options.length > MAX_MCQ_OPTIONS
        ) {
          errors.push(
            `${prefix}.${label}: mcq must have between ${MIN_MCQ_OPTIONS} and ${MAX_MCQ_OPTIONS} options (got ${options.length}).`
          );
        }
      }

      if (rawQuestion.type === "numeric") {
        const formulaUsed = validatedPayload.formula_used;
        if (typeof formulaUsed !== "string" || formulaUsed.trim().length === 0) {
          errors.push(
            `${prefix}.${label}: numeric question must include non-empty formula_used.`
          );
        }
        if (!hasStepByStepWorking(rawQuestion.explanation)) {
          errors.push(
            `${prefix}.${label}: numeric question explanation must include step-by-step working.`
          );
        }
      }

      return {
        type: rawQuestion.type as QuestionType,
        payload: validatedPayload,
        explanation: rawQuestion.explanation.trim(),
        difficulty: rawQuestion.difficulty,
      };
    };

    const primaryQuestion = validateQuestion(
      step.primary_question,
      "primary_question"
    );
    const alternativeQuestion = step.alternative_question
      ? validateQuestion(step.alternative_question, "alternative_question")
      : null;

    if (primaryQuestion) {
      normalizedSteps.push({
        title: step.title.trim(),
        theory_markdown: step.theory_markdown.trim(),
        spoken_text: spokenTrimmed,
        formula: step.formula?.trim() || null,
        primary_question: primaryQuestion,
        alternative_question: alternativeQuestion,
      });
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      topic_title: rawTopic.topic_title.trim(),
      steps: normalizedSteps,
    },
  };
}
