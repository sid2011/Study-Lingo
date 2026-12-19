import { splitChapterText } from "../splitter";

describe("splitChapterText", () => {
  it("splits a chapter by markdown and numbered headings", () => {
    const chapter = [
      "# Speed and Distance",
      "Speed measures how fast an object covers distance over time. ".repeat(5),
      "",
      "## 2. Acceleration",
      "Acceleration is the rate of change of velocity with respect to time. ".repeat(5),
      "",
      "Topic 3: Newton's Second Law",
      "Force equals mass multiplied by acceleration in SI units. ".repeat(5),
    ].join("\n");

    const chunks = splitChapterText(chapter);
    expect(chunks).toHaveLength(3);
    expect(chunks[0].title).toBe("Speed and Distance");
    expect(chunks[1].title).toBe("Acceleration");
    expect(chunks[2].title).toBe("Newton's Second Law");
  });

  it("falls back to splitting by size when no headings exist", () => {
    const paragraphs = Array.from({ length: 6 }, (_, i) =>
      `Paragraph ${i + 1}: ` + "Motion follows simple physical laws. ".repeat(8)
    ).join("\n\n");

    const chunks = splitChapterText(paragraphs, { maxChunkChars: 450 });
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.text.length).toBeLessThanOrEqual(450);
    }
  });

  it("returns empty array for blank text", () => {
    expect(splitChapterText("   \n\n  ")).toEqual([]);
  });
});
