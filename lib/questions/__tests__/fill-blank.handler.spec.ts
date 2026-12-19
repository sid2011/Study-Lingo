import { FillBlankHandler } from "../handlers/fill-blank.handler";

describe("FillBlankHandler", () => {
  const handler = new FillBlankHandler();
  const caseInsensitivePayload = {
    text_with_blank: "Water has the formula ____.",
    accepted_answers: ["H2O", "dihydrogen monoxide"],
    case_sensitive: false,
  };
  const caseSensitivePayload = {
    text_with_blank: "The symbol for sodium is ____.",
    accepted_answers: ["Na"],
    case_sensitive: true,
  };

  describe("validatePayload", () => {
    it("accepts a valid payload", () => {
      expect(handler.validatePayload(caseInsensitivePayload)).toEqual(
        caseInsensitivePayload
      );
    });

    it("rejects empty accepted_answers", () => {
      expect(() =>
        handler.validatePayload({
          text_with_blank: "____",
          accepted_answers: [],
          case_sensitive: false,
        })
      ).toThrow();
    });

    it("rejects blank entries in accepted_answers", () => {
      expect(() =>
        handler.validatePayload({
          text_with_blank: "____",
          accepted_answers: ["ok", "  "],
          case_sensitive: false,
        })
      ).toThrow();
    });

    it("rejects empty text_with_blank or non-boolean case_sensitive", () => {
      expect(() =>
        handler.validatePayload({
          text_with_blank: "  ",
          accepted_answers: ["a"],
          case_sensitive: false,
        })
      ).toThrow();
      expect(() =>
        handler.validatePayload({
          text_with_blank: "____",
          accepted_answers: ["a"],
          case_sensitive: "false",
        })
      ).toThrow();
    });
  });

  describe("toStudentView", () => {
    it("returns text_with_blank only", () => {
      const view = handler.toStudentView(caseInsensitivePayload);
      expect(view).toEqual({
        text_with_blank: caseInsensitivePayload.text_with_blank,
      });
      expect(view).not.toHaveProperty("accepted_answers");
      expect(view).not.toHaveProperty("case_sensitive");
    });
  });

  describe("checkAnswer", () => {
    it("trims whitespace, collapses multiple spaces, and matches case-insensitively", () => {
      expect(
        handler.checkAnswer(caseInsensitivePayload, { text: "  h2o  " })
      ).toEqual({ isCorrect: true });
      expect(
        handler.checkAnswer(caseInsensitivePayload, {
          text: "  Dihydrogen    Monoxide ",
        })
      ).toEqual({ isCorrect: true });
    });

    it("respects case_sensitive: true while still trimming and collapsing spaces", () => {
      expect(
        handler.checkAnswer(caseSensitivePayload, { text: "  Na  " })
      ).toEqual({ isCorrect: true });
      expect(handler.checkAnswer(caseSensitivePayload, { text: "na" })).toEqual(
        { isCorrect: false }
      );
      expect(handler.checkAnswer(caseSensitivePayload, { text: "NA" })).toEqual(
        { isCorrect: false }
      );
    });

    it("returns false for wrong or malformed answers without throwing", () => {
      expect(
        handler.checkAnswer(caseInsensitivePayload, { text: "CO2" })
      ).toEqual({ isCorrect: false });
      expect(handler.checkAnswer(caseInsensitivePayload, { text: 123 })).toEqual(
        { isCorrect: false }
      );
      expect(handler.checkAnswer(caseInsensitivePayload, undefined)).toEqual({
        isCorrect: false,
      });
    });
  });
});
