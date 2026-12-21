import { readFile } from "node:fs/promises";
import path from "node:path";

import { chunkPages } from "@/lib/generation/page-chunks";
import { extractPagesFromPdf } from "@/lib/generation/pdf";

const main = async () => {
  const [file, from, to, per] = process.argv.slice(2);

  if (!file || !from || !to) {
    throw new Error(
      "Usage: pnpm exec tsx scripts/preview-pages.ts <file.pdf> <fromPage> <toPage> [pagesPerChunk]"
    );
  }

  const resolved = path.resolve(process.cwd(), file);
  const pages = await extractPagesFromPdf(
    new Uint8Array(await readFile(resolved))
  );

  console.log(`PDF has ${pages.length} pages.`);

  const chunks = chunkPages(pages, {
    fromPage: Number(from),
    toPage: Number(to),
    pagesPerChunk: Number(per) || 3,
  });

  chunks.forEach((c, i) => {
    const preview = c.text.replace(/\s+/g, " ").slice(0, 100);
    console.log(`${i + 1}. ${c.title} [${c.text.length} chars] ${preview}`);
  });
};

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});