import { McqHandler } from "../handlers/mcq.handler";

describe("McqHandler", () => {
  const handler = new McqHandler();
  const payload = {
    options: ["m/s", "m/s^2", "kg", "N"],
    correct_index: 0,
  };

  describe("validatePayload", () => {
    it("accepts a valid payload", () => {
      expect(handler.validatePayload(payload)).toEqual(payload);
    });

    it("rejects empty options", () => {
      expect(() =>
        handler.validatePayload({ options: [], correct_index: 0 })
      ).toThrow();
    });

    it("rejects non-string or blank options", () => {
      expect(() =>
        handler.validatePayload({ options: ["ok", "   "], correct_index: 0 })
      ).toThrow();
      expect(() =>
        handler.validatePayload({ options: ["ok", 42], correct_index: 0 })
      ).toThrow();
    });

    it("rejects negative, fractional, or out-of-range correct_index", () => {
      expect(() =>
        handler.validatePayload({ options: ["a", "b"], correct_index: -1 })
      ).toThrow();
      expect(() =>
        handler.validatePayload({ options: ["a", "b"], correct_index: 2 })
      ).toThrow();
      expect(() =>
        handler.validatePayload({ options: ["a", "b"], correct_index: 0.5 })
      ).toThrow();
    });

    it("rejects non-object payloads", () => {
      expect(() => handler.validatePayload(null)).toThrow();
      expect(() => handler.validatePayload(["a"])).toThrow();
    });
  });

  describe("toStudentView", () => {
    it("returns options only and omits correct_index", () => {
      const view = handler.toStudentView(payload);
      expect(view).toEqual({ options: payload.options });
      expect(view).not.toHaveProperty("correct_index");
    });
  });

  describe("checkAnswer", () => {
    it("returns true for the matching index", () => {
      expect(handler.checkAnswer(payload, { selected_index: 0 })).toEqual({
        isCorrect: true,
      });
    });

    it("returns false for a wrong index", () => {
      expect(handler.checkAnswer(payload, { selected_index: 2 })).toEqual({
        isCorrect: false,
      });
    });

    it("returns false for out-of-range or malformed student answers without throwing", () => {
      expect(handler.checkAnswer(payload, { selected_index: 99 })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { selected_index: -1 })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { selected_index: "0" })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, { selected_index: NaN })).toEqual({
        isCorrect: false,
      });
      expect(handler.checkAnswer(payload, null)).toEqual({
        isCorrect: false,
      });
    });
  });
});
