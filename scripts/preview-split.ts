import { readFile } from "node:fs/promises";
import path from "node:path";

import { splitChapterText } from "@/lib/generation";
import { extractTextFromBuffer } from "@/lib/generation/pdf";

const main = async () => {
  const file = process.argv[2];
  const maxChars = Number(process.argv[3]) || 7000;

  if (!file) {
    throw new Error(
      "Usage: pnpm exec tsx scripts/preview-split.ts <file> [maxChars]"
    );
  }

  const resolved = path.resolve(process.cwd(), file);
  const buffer = new Uint8Array(await readFile(resolved));
  const text = await extractTextFromBuffer(buffer, resolved);

  console.log(`Extracted ${text.length} characters.`);

  const chunks = splitChapterText(text, { maxChunkChars: maxChars });

  chunks.forEach((c, i) =>
    console.log(`${i + 1}. [${c.text.length} chars] ${c.title}`)
  );
};

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});