import {
  createDefaultQuestionTypeRegistry,
  QuestionTypeRegistry,
} from "../question-type-registry";

const FORBIDDEN_STUDENT_KEYS = [
  "correct_index",
  "accepted_answers",
  "value",
  "tolerance",
  "formula_used",
];

describe("QuestionTypeRegistry", () => {
  const registry = createDefaultQuestionTypeRegistry();

  it("resolves all built-in question types", () => {
    expect(registry.has("mcq")).toBe(true);
    expect(registry.has("fill_blank")).toBe(true);
    expect(registry.has("numeric")).toBe(true);
    expect(registry.listTypes().sort()).toEqual([
      "fill_blank",
      "mcq",
      "numeric",
    ]);
  });

  it("throws a clear error for unknown question types", () => {
    expect(() => registry.get("drag_drop")).toThrow(/Unknown question type/);
    expect(() => registry.validatePayload("drag_drop", {})).toThrow(
      /Unknown question type/
    );
    expect(() => registry.toStudentView("drag_drop", {})).toThrow(
      /Unknown question type/
    );
    expect(() => registry.checkAnswer("drag_drop", {}, {})).toThrow(
      /Unknown question type/
    );
  });

  it("rejects duplicate registration", () => {
    const custom = new QuestionTypeRegistry();
    const handler = {
      type: "custom_type",
      validatePayload: (p: unknown) => p,
      toStudentView: () => ({}),
      checkAnswer: () => ({ isCorrect: true }),
    };

    custom.register(handler);
    expect(() => custom.register(handler)).toThrow(/already registered/);
  });

  it("never leaks answer keys in toStudentView for any registered type", () => {
    const samples = [
      {
        type: "mcq",
        payload: { options: ["A", "B", "C"], correct_index: 1 },
      },
      {
        type: "fill_blank",
        payload: {
          text_with_blank: "The sky is ____.",
          accepted_answers: ["blue"],
          case_sensitive: false,
        },
      },
      {
        type: "numeric",
        payload: {
          value: 42,
          unit: "m",
          tolerance: 0.5,
          formula_used: "d = v * t",
        },
      },
    ];

    for (const sample of samples) {
      const view = registry.toStudentView(
        sample.type,
        sample.payload
      ) as Record<string, unknown>;

      for (const forbidden of FORBIDDEN_STUDENT_KEYS) {
        expect(view).not.toHaveProperty(forbidden);
      }
    }
  });
});
