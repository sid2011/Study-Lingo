import { NumericHandler } from "../handlers/numeric.handler";

describe("NumericHandler", () => {
  const handler = new NumericHandler();
  const payload = {
    value: 10,
    unit: "N",
    tolerance: 0.25,
    formula_used: "F = m * a",
  };

  describe("validatePayload", () => {
    it("accepts a valid payload", () => {
      expect(handler.validatePayload(payload)).toEqual(payload);
    });

    it("accepts zero tolerance", () => {
      expect(
        handler.validatePayload({ ...payload, tolerance: 0 })
      ).toMatchObject({ tolerance: 0 });
    });

    it("rejects negative tolerance", () => {
      expect(() =>
        handler.validatePayload({ ...payload, tolerance: -0.1 })
      ).toThrow();
    });

    it("rejects NaN or Infinity for value or tolerance", () => {
      expect(() =>
        handler.validatePayload({ ...payload, value: NaN })
      ).toThrow();
      expect(() =>
        handler.validatePayload({ ...payload, value: Infinity })
      ).toThrow();
      expect(() =>
        handler.validatePayload({ ...payload, tolerance: Infinity })
      ).toThrow();
    });

    it("rejects missing formula_used or non-string unit", () => {
      expect(() =>
        handler.validatePayload({ ...payload, formula_used: " " })
      ).toThrow();
      expect(() =>
        handler.validatePayload({ ...payload, unit: 123 })
      ).toThrow();
    });
  });

  describe("toStudentView", () => {
    it("returns unit only and omits value, tolerance, and formula_used", () => {
      const view = handler.toStudentView(payload);
      expect(view).toEqual({ unit: "N" });
      expect(view).not.toHaveProperty("value");
      expect(view).not.toHaveProperty("tolerance");
      expect(view).not.toHaveProperty("formula_used");
    });
  });

  describe("checkAnswer", () => {
    it("returns true for exact match and exact tolerance boundaries", () => {
      expect(handler.checkAnswer(payload, { value: 10 })).toEqual({
        isCorrect: true,
      });
      expect(handler.checkAnswer(payload, { value: 10.25 })).toEqual({
        isCorrect: true,
      });
      expect(handler.checkAnswer(payload, { value: 9.75 })).toEqual({
        isCorrect: true,
      });
    });

    it("returns false just outside tolerance boundaries", () => {
      expect(handler.checkAnswer(payload, { value: 10.26 })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { value: 9.74 })).toEqual({
        isCorrect: false,
      });
    });

    it("returns false for NaN, Infinity, -Infinity, and non-numbers without throwing", () => {
      expect(handler.checkAnswer(payload, { value: NaN })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { value: Infinity })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { value: -Infinity })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { value: "10" })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, null)).toEqual({
        isCorrect: false,
      });
    });
  });
});
