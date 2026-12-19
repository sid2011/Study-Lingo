import { createDefaultQuestionTypeRegistry } from "@/lib/questions";

import { SCIENCE_SEED_DATA, validateSeedData } from "../science-seed-data";

describe("SCIENCE_SEED_DATA", () => {
  const registry = createDefaultQuestionTypeRegistry();

  it("validates every seeded question payload through QuestionTypeRegistry", () => {
    const count = validateSeedData(SCIENCE_SEED_DATA, registry);
    expect(count).toBeGreaterThanOrEqual(24);
  });

  it("covers Physics, Chemistry, and Biology with 1 chapter, 2 topics, 3 steps each", () => {
    expect(SCIENCE_SEED_DATA.map((s) => s.slug)).toEqual([
      "physics",
      "chemistry",
      "biology",
    ]);

    for (const subject of SCIENCE_SEED_DATA) {
      expect(subject.chapters).toHaveLength(1);
      const chapter = subject.chapters[0];
      expect(chapter.topics).toHaveLength(2);

      for (const topic of chapter.topics) {
        expect(topic.status).toBe("published");
        expect(topic.steps).toHaveLength(3);

        let alternativeCount = 0;
        for (const step of topic.steps) {
          expect(step.status).toBe("published");
          expect(step.spokenText).toBeTruthy();

          const primaryQuestions = step.questions.filter(
            (q) => q.role === "primary"
          );
          const alternativeQuestions = step.questions.filter(
            (q) => q.role === "alternative"
          );

          expect(primaryQuestions).toHaveLength(1);
          expect(alternativeQuestions.length).toBeLessThanOrEqual(1);
          alternativeCount += alternativeQuestions.length;

          for (const question of step.questions) {
            expect(question.status).toBe("published");
            expect(question.explanation.trim().length).toBeGreaterThan(0);
          }
        }

        expect(alternativeCount).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
