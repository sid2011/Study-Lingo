import { validateGeneratedTopic } from "../schema";
import { makeValidRawTopic } from "./fixtures";

describe("validateGeneratedTopic", () => {
  it("accepts a valid topic and maps flat fields to Phase 1 payload shapes", () => {
    const result = validateGeneratedTopic(makeValidRawTopic());
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.steps).toHaveLength(3);
    expect(result.data.steps[0].primary_question.payload).toEqual({
      question: "An object covers 120 m in 15 s. What is its speed?",
      value: 8,
      unit: "m/s",
      tolerance: 0.1,
      formula_used: "v = d / t",
    });
    expect(result.data.steps[1].primary_question.payload).toEqual({
      question: "What is the SI unit of speed?",
      options: ["m/s", "kg", "N", "J"],
      correct_index: 0,
    });
    expect(result.data.steps[2].primary_question.payload).toEqual({
      text_with_blank:
        "An object starting from rest has an ____ velocity of zero.",
      accepted_answers: ["initial"],
      case_sensitive: false,
    });
  });

  it("rejects too few steps with a clear message", () => {
    const raw = makeValidRawTopic();
    raw.steps = raw.steps.slice(0, 2);

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /between 3 and 7/.test(e))).toBe(true);
  });

  it("rejects missing spoken_text", () => {
    const raw = makeValidRawTopic();
    raw.steps[0].spoken_text = "   ";

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /spoken_text/.test(e))).toBe(true);
  });

  it("rejects markdown symbols in spoken_text", () => {
    const raw = makeValidRawTopic();
    raw.steps[0].spoken_text = "Speed uses **distance** divided by time.";

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /markdown/i.test(e))).toBe(true);
  });

  it("rejects spoken_text longer than 120 words", () => {
    const raw = makeValidRawTopic();
    raw.steps[0].spoken_text = Array(125).fill("word").join(" ");

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /120 words/.test(e))).toBe(true);
  });

  it("rejects mcq correct_index out of range", () => {
    const raw = makeValidRawTopic();
    (raw.steps[1].primary_question as Record<string, unknown>).correct_index =
      9;

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /correct_index/.test(e))).toBe(true);
  });

  it("rejects mcq with fewer than 3 options", () => {
    const raw = makeValidRawTopic();
    (raw.steps[1].primary_question as Record<string, unknown>).options = [
      "m/s",
      "kg",
    ];

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /between 3 and 4 options/.test(e))).toBe(
      true
    );
  });

  it("rejects numeric question without formula_used", () => {
    const raw = makeValidRawTopic();
    (raw.steps[0].primary_question as Record<string, unknown>).formula_used =
      "";

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /formula_used/.test(e))).toBe(true);
  });

  it("rejects numeric question without step-by-step working", () => {
    const raw = makeValidRawTopic();
    raw.steps[0].primary_question.explanation = "The answer is 8.";

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /step-by-step/.test(e))).toBe(true);
  });

  it("rejects unknown question type", () => {
    const raw = makeValidRawTopic();
    raw.steps[1].primary_question.type = "drag_drop";

    const result = validateGeneratedTopic(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => /unknown question type/i.test(e))).toBe(
      true
    );
  });
});
