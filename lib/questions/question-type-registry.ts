import { FillBlankHandler } from "./handlers/fill-blank.handler";
import { McqHandler } from "./handlers/mcq.handler";
import { NumericHandler } from "./handlers/numeric.handler";
import type { CheckAnswerResult, QuestionTypeHandler } from "./types";

export class QuestionTypeRegistry {
  private readonly handlers = new Map<string, QuestionTypeHandler>();

  register(handler: QuestionTypeHandler): this {
    if (!handler.type || handler.type.trim().length === 0) {
      throw new Error("Question type handler must declare a non-empty type.");
    }

    if (this.handlers.has(handler.type)) {
      throw new Error(
        `Question type handler for "${handler.type}" is already registered.`
      );
    }

    this.handlers.set(handler.type, handler);
    return this;
  }

  has(type: string): boolean {
    return this.handlers.has(type);
  }

  listTypes(): string[] {
    return Array.from(this.handlers.keys());
  }

  get(type: string): QuestionTypeHandler {
    const handler = this.handlers.get(type);
    if (!handler) {
      const known = this.listTypes().join(", ") || "none";
      throw new Error(
        `Unknown question type "${type}". Registered types: ${known}.`
      );
    }
    return handler;
  }

  validatePayload(type: string, payload: unknown): unknown {
    return this.get(type).validatePayload(payload);
  }

  toStudentView(type: string, payload: unknown): unknown {
    return this.get(type).toStudentView(payload);
  }

  checkAnswer(
    type: string,
    payload: unknown,
    answer: unknown
  ): CheckAnswerResult {
    return this.get(type).checkAnswer(payload, answer);
  }
}

export function createDefaultQuestionTypeRegistry(): QuestionTypeRegistry {
  return new QuestionTypeRegistry()
    .register(new McqHandler())
    .register(new FillBlankHandler())
    .register(new NumericHandler());
}
