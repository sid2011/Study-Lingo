import {
  createDefaultQuestionTypeRegistry,
  type QuestionTypeRegistry,
} from "../questions";
import { buildRetryPrompt, buildTopicPrompt } from "./prompt";
import {
  GEMINI_TOPIC_RESPONSE_SCHEMA,
  validateGeneratedTopic,
} from "./schema";
import type {
  GeminiClient,
  GenerateTopicInput,
  GenerateTopicResult,
} from "./types";

export interface GenerateTopicDependencies {
  client: GeminiClient;
  registry?: QuestionTypeRegistry;
  maxValidationRetries?: number;
  maxTransientRetries?: number;
  baseBackoffMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const DEFAULT_MAX_VALIDATION_RETRIES = 2; // 3 total attempts
const DEFAULT_MAX_TRANSIENT_RETRIES = 3;
const DEFAULT_BASE_BACKOFF_MS = 500;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHttpStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const record = error as Record<string, unknown>;

  for (const key of ["status", "statusCode", "code"]) {
    const val = record[key];
    if (typeof val === "number") return val;
  }

  if (typeof record.message === "string") {
    const match = /\b(429|5\d{2})\b/.exec(record.message);
    if (match) return Number(match[1]);
  }

  return null;
}

function isRetryableStatus(status: number | null): boolean {
  return status === 429 || (status !== null && status >= 500 && status < 600);
}

async function callWithBackoff(
  prompt: string,
  client: GeminiClient,
  maxTransientRetries: number,
  baseBackoffMs: number,
  sleep: (ms: number) => Promise<void>
): Promise<string> {
  let attempt = 0;

  while (true) {
    try {
      return await client.generateJson({
        prompt,
        responseSchema: GEMINI_TOPIC_RESPONSE_SCHEMA,
      });
    } catch (error) {
      const status = getHttpStatus(error);
      if (!isRetryableStatus(status) || attempt >= maxTransientRetries) {
        throw error;
      }

      const delayMs = baseBackoffMs * 2 ** attempt;
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

export async function generateTopic(
  input: GenerateTopicInput,
  deps: GenerateTopicDependencies
): Promise<GenerateTopicResult> {
  const registry = deps.registry ?? createDefaultQuestionTypeRegistry();
  const maxValidationRetries =
    deps.maxValidationRetries ?? DEFAULT_MAX_VALIDATION_RETRIES;
  const maxTransientRetries =
    deps.maxTransientRetries ?? DEFAULT_MAX_TRANSIENT_RETRIES;
  const baseBackoffMs = deps.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;
  const sleep = deps.sleep ?? defaultSleep;

  const basePrompt = buildTopicPrompt(input);
  let lastErrors: string[] = [];
  const totalAttempts = maxValidationRetries + 1;

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
    const prompt =
      attempt === 1
        ? basePrompt
        : buildRetryPrompt(basePrompt, lastErrors);

    let rawText: string;
    try {
      rawText = await callWithBackoff(
        prompt,
        deps.client,
        maxTransientRetries,
        baseBackoffMs,
        sleep
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        errors: [`Gemini request failed: ${message}`],
        attempts: attempt,
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      lastErrors = [`Invalid JSON response: ${message}`];
      continue;
    }

    const validated = validateGeneratedTopic(parsedJson, registry);
    if (validated.ok) {
      return {
        ok: true,
        data: validated.data,
        attempts: attempt,
      };
    }

    lastErrors = validated.errors;
  }

  return {
    ok: false,
    errors: lastErrors,
    attempts: totalAttempts,
  };
}
