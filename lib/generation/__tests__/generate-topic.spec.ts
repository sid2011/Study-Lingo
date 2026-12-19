import { getGeminiConfigFromEnv } from "../gemini-client";
import { generateTopic } from "../generate-topic";
import type { GeminiClient, GeminiGenerateRequest } from "../types";
import { makeValidRawTopic } from "./fixtures";

const sampleInput = {
  topicTitle: "Motion Basics",
  topicText: "Speed is distance divided by time. SI unit is m/s.",
  language: "en" as const,
  syllabusLabel: "Class 9 CBSE",
  subject: "Physics",
};

describe("generateTopic", () => {
  it("succeeds on first try", async () => {
    const calls: GeminiGenerateRequest[] = [];
    const client: GeminiClient = {
      async generateJson(req) {
        calls.push(req);
        return JSON.stringify(makeValidRawTopic());
      },
    };

    const result = await generateTopic(sampleInput, { client });
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(1);
    expect(calls).toHaveLength(1);
  });

  it("retries with validation errors fed back into the prompt and succeeds on attempt 2", async () => {
    const calls: GeminiGenerateRequest[] = [];
    const invalid = makeValidRawTopic();
    invalid.steps[0].spoken_text = "Bad **markdown** here.";

    const client: GeminiClient = {
      async generateJson(req) {
        calls.push(req);
        return JSON.stringify(calls.length === 1 ? invalid : makeValidRawTopic());
      },
    };

    const result = await generateTopic(sampleInput, { client });
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[1].prompt).toContain("markdown");
  });

  it("fails after 3 total invalid responses", async () => {
    const calls: GeminiGenerateRequest[] = [];
    const invalid = makeValidRawTopic();
    invalid.steps = invalid.steps.slice(0, 1);

    const client: GeminiClient = {
      async generateJson(req) {
        calls.push(req);
        return JSON.stringify(invalid);
      },
    };

    const result = await generateTopic(sampleInput, { client });
    expect(result.ok).toBe(false);
    expect(result.attempts).toBe(3);
    expect(calls).toHaveLength(3);
    if (result.ok) return;
    expect(result.errors.some((e) => /between 3 and 7/.test(e))).toBe(true);
  });

  it("uses exponential backoff on HTTP 429 and 5xx errors", async () => {
    const delays: number[] = [];
    let count = 0;

    const client: GeminiClient = {
      async generateJson() {
        count += 1;
        if (count === 1) {
          throw Object.assign(new Error("Rate limited"), { status: 429 });
        }
        if (count === 2) {
          throw Object.assign(new Error("Server error"), { status: 503 });
        }
        return JSON.stringify(makeValidRawTopic());
      },
    };

    const result = await generateTopic(sampleInput, {
      client,
      baseBackoffMs: 100,
      sleep: async (ms) => {
        delays.push(ms);
      },
    });

    expect(result.ok).toBe(true);
    expect(count).toBe(3);
    expect(delays).toEqual([100, 200]);
  });

  it("fails clearly when GEMINI_API_KEY or GEMINI_MODEL is unset", () => {
    expect(() => getGeminiConfigFromEnv({})).toThrow(/GEMINI_API_KEY/);
    expect(() =>
      getGeminiConfigFromEnv({ GEMINI_API_KEY: "test-key" })
    ).toThrow(/GEMINI_MODEL/);
  });
});
