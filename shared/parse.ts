import type { ParsedIngredient } from "./types";

const LABEL_PREFIX = /^\s*(?:ingredients?|ingrédients?|inci|ingredientes|inhaltsstoffe|composition)\s*[:\-]\s*/i;
const MAY_CONTAIN = /(?:\[\s*)?(?:\+\/-|\+\/−|±|may contain|peut contenir|kann enthalten|puede contener)\s*:?/i;
const NOISE = /(www\.|https?:|made in|\bml\b|fl\.?\s?oz|\bbatch\b|\blot\b|\bexp\b)/i;
const SEPARATORS = new Set([",", ";", "•", "·", "|", "\n", "\r"]);

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[‐-―−]/g, "-")
    .replace(/\bci\s?(\d{5})\b/g, "ci $1")
    .replace(/[*†‡®™]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s.\-:]+|[\s.\-:]+$/g, "")
    .trim();
}

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && SEPARATORS.has(char)) {
      parts.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
}

function cleanDisplay(raw: string): string {
  return raw
    .replace(/[[\]{}]/g, "")
    .replace(MAY_CONTAIN, "")
    .replace(/^[\s*.\-:+/]+|[\s*.\-:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function candidatesFor(display: string): string[] {
  const base = normalize(display);
  const outside = normalize(display.replace(/\([^)]*\)/g, " "));
  const inside = [...display.matchAll(/\(([^)]*)\)/g)].map((m) => normalize(m[1] ?? ""));
  const slashParts = base.includes("/") ? base.split("/").map(normalize) : [];
  const all = [base, outside, ...inside, ...slashParts].filter((c) => c.length > 1);
  return [...new Set(all)];
}

export function parseIngredients(input: string): ParsedIngredient[] {
  const text = input.replace(LABEL_PREFIX, "").replace(/\.\s+(?=[A-Za-z([])/g, ", ");
  const markerIndex = text.search(MAY_CONTAIN);
  const segments: { text: string; mayContain: boolean }[] =
    markerIndex === -1
      ? [{ text, mayContain: false }]
      : [
          { text: text.slice(0, markerIndex), mayContain: false },
          { text: text.slice(markerIndex), mayContain: true },
        ];

  const parsed: ParsedIngredient[] = [];
  const seen = new Set<string>();

  for (const segment of segments) {
    for (const raw of splitTopLevel(segment.text)) {
      const display = cleanDisplay(raw);
      if (!display || display.length > 140 || NOISE.test(display) || !/[a-z]/i.test(display)) continue;
      const key = normalize(display);
      if (seen.has(key)) continue;
      seen.add(key);
      parsed.push({
        display,
        candidates: candidatesFor(display),
        position: parsed.length,
        mayContain: segment.mayContain,
      });
    }
  }

  return parsed;
}
