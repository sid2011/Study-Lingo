export async function extractTextFromBuffer(
  buffer: Uint8Array,
  filename: string
): Promise<string> {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return new TextDecoder("utf-8").decode(buffer);
  }

  if (lower.endsWith(".pdf")) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(buffer);
    const { text } = await extractText(pdf, { mergePages: true });
    return Array.isArray(text) ? text.join("\n\n") : text;
  }

  throw new Error(
    `Unsupported file type for "${filename}". Only .txt, .md, and .pdf files are supported.`
  );
}
export async function extractPagesFromPdf(
  buffer: Uint8Array
): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(buffer);
  const { text } = await extractText(pdf, { mergePages: false });
  return Array.isArray(text) ? text : [text];
}