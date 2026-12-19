import { GoogleGenAI } from "@google/genai";

import type { GeminiClient, GeminiGenerateRequest } from "./types";

export interface GeminiEnvConfig {
  apiKey: string;
  model: string;
}

export function getGeminiConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env
): GeminiEnvConfig {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim();

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add GEMINI_API_KEY to your server environment."
    );
  }

  if (!model) {
    throw new Error(
      "GEMINI_MODEL is not set. Specify the Gemini model ID in GEMINI_MODEL."
    );
  }

  return { apiKey, model };
}

export function createGeminiClientFromEnv(
  env: NodeJS.ProcessEnv = process.env
): GeminiClient {
  const { apiKey, model } = getGeminiConfigFromEnv(env);
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateJson(request: GeminiGenerateRequest): Promise<string> {
      const response = await ai.models.generateContent({
        model,
        contents: request.prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: request.responseSchema,
          temperature: 0.2,
        },
      });

      const text = response.text;
      if (!text || text.trim().length === 0) {
        throw new Error("Gemini returned an empty response body.");
      }

      return text;
    },
  };
}
