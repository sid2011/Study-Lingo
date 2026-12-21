import type { GenerateTopicInput } from "./types";

const LANGUAGE_LABELS: Record<GenerateTopicInput["language"], string> = {
  en: "English",
  ml: "Malayalam",
};

export function buildTopicPrompt(input: GenerateTopicInput): string {
  const languageName = LANGUAGE_LABELS[input.language];
  const subjectLower = input.subject.toLowerCase();

  const subjectHints: string[] = [];
  if (subjectLower.includes("physics")) {
    subjectHints.push(
      "For Physics numerical questions, always include formula_used, appropriate SI unit, reasonable non-negative tolerance, and a step-by-step solution in explanation (e.g., Step 1: formula, Step 2: substitute, Step 3: calculate)."
    );
  }
  if (subjectLower.includes("chemistry")) {
    subjectHints.push(
      "For Chemistry, include equation-balancing, symbol, or valency questions where relevant to the textbook excerpt."
    );
  }

  return [
    `You are an expert science curriculum designer creating bite-sized micro-lesson steps for students.`,
    ``,
    `Context:`,
    `- Subject: ${input.subject}`,
    `- Syllabus / Class: ${input.syllabusLabel}`,
    `- Output language: ${languageName} (${input.language})`,
    `- Topic title: ${input.topicTitle}`,
    ``,
    `Strict authoring rules:`,
    `1. Create between 3 and 7 short steps. Each step must be teachable in under 2 minutes.`,
    `2. Write theory_markdown in simple words using your own phrasing. Do NOT copy sentences verbatim from the textbook excerpt.`,
    `3. Write spoken_text as a natural spoken-out version of the step's theory (maximum 120 words). Use NO markdown, bullets, asterisks, hashes, backticks, brackets, or special symbols. Write every formula and chemical formula out in words (for example: "v equals u plus a times t", "H two O").`,
    `4. Each step must have a primary_question, and optionally an alternative_question (use null when not needed).`,
    `5. Every question must be answerable ONLY from the theory of its own step.`,
    `6. Allowed question types: "mcq" (a "question" string with the full question text, 3 to 4 options with plausible wrong distractors and 0-based correct_index), "fill_blank" (text_with_blank containing ____, non-empty accepted_answers, boolean case_sensitive), and "numeric" (a "question" string with the full question text including every number needed, finite value, unit string, non-negative tolerance, non-empty formula_used).`,
    `7. Every question must have a verified correct answer and a clear, concise explanation. Every mcq and numeric question MUST include a non-empty "question" field.`,
    `8. Use plain text for formulas in theory_markdown and formula fields (for example: "v = u + at", "H2O").`,
    `9. Return all student-facing text (titles, theory_markdown, spoken_text, options, text_with_blank, explanation) in ${languageName}.`,
    ...subjectHints.map((hint, idx) => `${10 + idx}. ${hint}`),
    ``,
    `Textbook excerpt for this topic:`,
    `"""`,
    input.topicText.trim(),
    `"""`,
  ].join("\n");
}

export function buildRetryPrompt(
  basePrompt: string,
  validationErrors: string[]
): string {
  return [
    basePrompt,
    ``,
    `Your previous JSON output failed validation with the following errors. Fix every error and return valid JSON matching the schema:`,
    ...validationErrors.map((err) => `- ${err}`),
  ].join("\n");
}
