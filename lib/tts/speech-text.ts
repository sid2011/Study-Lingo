const NAMES: Record<string, string> = {
  CO2: "carbon dioxide",
  CO: "carbon monoxide",
  O2: "oxygen",
  N2: "nitrogen",
  NaCl: "sodium chloride",
  ATP: "A T P",
  DNA: "D N A",
  RNA: "R N A",
};

const NAME_REGEX = new RegExp(
  `\\b(${Object.keys(NAMES)
    .sort((a, b) => b.length - a.length)
    .join("|")})\\b`,
  "g"
);

export const toSpeech = (input: string): string => {
  let text = input;

  text = text.replace(/_{2,}/g, " blank ");
  text = text.replace(/^\s*[-•]\s+/gm, "");

  text = text
    .replace(/\s*->\s*/g, " gives ")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s\+\s/g, " plus ")
    .replace(/\s\*\s/g, " times ")
    .replace(/\s\/\s/g, " divided by ")
    .replace(/\s-\s/g, " minus ");

  text = text.replace(/[`*#_>]/g, "");

  text = text
    .replace(/\bm\/s\s*(\^2|²)/g, "meters per second squared")
    .replace(/\bm\/s\b/g, "meters per second")
    .replace(/\bkg\b/g, "kilograms");

  text = text.replace(NAME_REGEX, (match) => NAMES[match]);

  // Remaining formulas such as H2O or C6H12O6: "H 2 O", "C 6 H 12 O 6".
  text = text.replace(/\b[A-Z][A-Za-z0-9]*\d[A-Za-z0-9]*\b/g, (token) =>
    token.replace(/[A-Z][a-z]?|\d+/g, " $& ").replace(/\s+/g, " ").trim()
  );

  return text.replace(/\s+/g, " ").trim();
};