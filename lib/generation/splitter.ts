import type { TopicChunk } from "./types";

export interface SplitChapterOptions {
  maxChunkChars?: number;
  minChunkChars?: number;
  defaultTopicPrefix?: string;
}

const DEFAULT_MAX_CHUNK_CHARS = 3500;
const DEFAULT_MIN_CHUNK_CHARS = 120;

function isHeadingLine(line: string): { isHeading: boolean; title: string } {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 100) {
    return { isHeading: false, title: "" };
  }

  // Markdown headings: #, ##, ### (strip optional leading numbering like "2. " or "1.1 ")
  const mdMatch = /^#{1,4}\s+(.+)$/.exec(trimmed);
  if (mdMatch) {
    const cleaned = mdMatch[1]
      .trim()
      .replace(/^\d+(?:\.\d+)*\s*[.)]\s+/, "")
      .trim();
    return { isHeading: true, title: cleaned || mdMatch[1].trim() };
  }

  // Explicit Topic/Section/Unit heading
  const keywordMatch =
    /^(?:topic|section|unit|lesson)\s+\d+(?:\.\d+)*[:.\-\s]+(.+)$/i.exec(trimmed);
  if (keywordMatch) {
    return { isHeading: true, title: keywordMatch[1].trim() || trimmed };
  }

  // Numbered heading like "1.1 Motion" or "2. Newton's Laws" (not ending in sentence period)
  const numberedMatch = /^(\d+(?:\.\d+)*)\s*[.)]?\s+([A-Z][^.!?;]{2,80})$/.exec(
    trimmed
  );
  if (numberedMatch) {
    return { isHeading: true, title: numberedMatch[2].trim() };
  }

  // Short ALL-CAPS heading line with at least 2 letters and no trailing period
  const letters = trimmed.replace(/[^A-Za-z]/g, "");
  if (
    letters.length >= 4 &&
    trimmed === trimmed.toUpperCase() &&
    !/[.?!]$/.test(trimmed) &&
    trimmed.split(/\s+/).length <= 10
  ) {
    const titleCased = trimmed
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return { isHeading: true, title: titleCased };
  }

  return { isHeading: false, title: "" };
}

function splitTextBySize(
  title: string,
  text: string,
  maxChunkChars: number
): TopicChunk[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxChunkChars) {
    return [{ title, text: normalized }];
  }

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: TopicChunk[] = [];
  let current = "";
  let partIndex = 1;

  const pushChunk = (body: string) => {
    const cleaned = body.trim();
    if (!cleaned) return;
    chunks.push({
      title: `${title} (Part ${partIndex})`,
      text: cleaned,
    });
    partIndex += 1;
  };

  for (const para of paragraphs) {
    if (para.length > maxChunkChars) {
      if (current) {
        pushChunk(current);
        current = "";
      }
      // Hard-split oversized single paragraph on sentence or whitespace boundary.
      let remaining = para;
      while (remaining.length > maxChunkChars) {
        let cut = remaining.lastIndexOf(". ", maxChunkChars);
        if (cut < Math.floor(maxChunkChars * 0.4)) {
          cut = remaining.lastIndexOf(" ", maxChunkChars);
        }
        if (cut <= 0) {
          cut = maxChunkChars;
        } else {
          cut += 1;
        }
        pushChunk(remaining.slice(0, cut));
        remaining = remaining.slice(cut).trim();
      }
      current = remaining;
      continue;
    }

    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length > maxChunkChars) {
      pushChunk(current);
      current = para;
    } else {
      current = candidate;
    }
  }

  if (current.trim()) {
    if (chunks.length === 0) {
      chunks.push({ title, text: current.trim() });
    } else {
      pushChunk(current);
    }
  }

  return chunks;
}

export function splitChapterText(
  rawText: string,
  options: SplitChapterOptions = {}
): TopicChunk[] {
  const maxChunkChars = options.maxChunkChars ?? DEFAULT_MAX_CHUNK_CHARS;
  const minChunkChars = options.minChunkChars ?? DEFAULT_MIN_CHUNK_CHARS;
  const prefix = options.defaultTopicPrefix ?? "Topic";

  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  const lines = normalized.split("\n");
  const sections: TopicChunk[] = [];
  let currentTitle: string | null = null;
  let currentLines: string[] = [];
  let headingCount = 0;

  const flushSection = () => {
    const body = currentLines.join("\n").trim();
    if (!body) {
      currentLines = [];
      return;
    }
    sections.push({
      title: currentTitle || `${prefix} ${sections.length + 1}`,
      text: body,
    });
    currentLines = [];
  };

  for (const line of lines) {
    const heading = isHeadingLine(line);
    if (heading.isHeading) {
      headingCount += 1;
      flushSection();
      currentTitle = heading.title;
    } else {
      currentLines.push(line);
    }
  }
  flushSection();

  // If no headings were detected (or only tiny stray sections), fall back to size-based splitting.
  if (headingCount === 0) {
    return splitTextBySize(`${prefix} 1`, normalized, maxChunkChars);
  }

  const merged: TopicChunk[] = [];
  for (const section of sections) {
    if (
      merged.length > 0 &&
      section.text.length < minChunkChars &&
      merged[merged.length - 1].text.length + section.text.length + 2 <=
        maxChunkChars
    ) {
      merged[merged.length - 1] = {
        ...merged[merged.length - 1],
        text: `${merged[merged.length - 1].text}\n\n${section.title}\n${section.text}`,
      };
    } else {
      merged.push(section);
    }
  }

  const finalChunks: TopicChunk[] = [];
  for (const section of merged) {
    finalChunks.push(
      ...splitTextBySize(section.title, section.text, maxChunkChars)
    );
  }

  return finalChunks;
}
