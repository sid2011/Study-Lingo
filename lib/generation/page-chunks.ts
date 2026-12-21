import type { TopicChunk } from "./types";

export interface PageChunkOptions {
  fromPage?: number;
  toPage?: number;
  pagesPerChunk?: number;
}

// Pages are 1-based and inclusive, counted as in a PDF viewer.
export function chunkPages(
  pages: string[],
  options: PageChunkOptions = {}
): TopicChunk[] {
  const from = Math.max(1, options.fromPage ?? 1);
  const to = Math.min(pages.length, options.toPage ?? pages.length);
  const size = Math.max(1, options.pagesPerChunk ?? 3);

  const chunks: TopicChunk[] = [];

  for (let start = from; start <= to; start += size) {
    const end = Math.min(start + size - 1, to);

    const text = pages
      .slice(start - 1, end)
      .map((p) => p.trim())
      .filter(Boolean)
      .join("\n\n")
      .trim();

    if (text.length < 200) continue;

    chunks.push({
      title: end === start ? `Page ${start}` : `Pages ${start}-${end}`,
      text,
    });
  }

  return chunks;
}