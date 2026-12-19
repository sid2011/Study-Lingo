import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../../..");

const FORBIDDEN_IMPORT_PATTERNS = [
  /from\s+["']@google\/genai["']/,
  /require\(\s*["']@google\/genai["']\s*\)/,
  /from\s+["'](?:@\/|\.\.\/)+lib\/generation(?:\/[^"']*)?["']/,
  /require\(\s*["'](?:@\/|\.\.\/)+lib\/generation(?:\/[^"']*)?["']\s*\)/,
];

function walkFiles(dir: string, excludedPrefixes: string[] = []): string[] {
  const results: string[] = [];

  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(ROOT, full).replace(/\\/g, "/");

    if (excludedPrefixes.some((prefix) => rel.startsWith(prefix))) {
      continue;
    }

    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkFiles(full, excludedPrefixes));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) {
      results.push(full);
    }
  }

  return results;
}

describe("client/student import boundary", () => {
  it("prevents app pages, student routes, components, actions, and store from importing lib/generation or @google/genai", () => {
    const files = [
      ...walkFiles(path.join(ROOT, "app"), ["app/api/admin/"]),
      ...walkFiles(path.join(ROOT, "components")),
      ...walkFiles(path.join(ROOT, "actions")),
      ...walkFiles(path.join(ROOT, "store")),
    ];

    const violations: string[] = [];

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_IMPORT_PATTERNS) {
        if (pattern.test(content)) {
          violations.push(
            `${path.relative(ROOT, file)} matched ${pattern.toString()}`
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
