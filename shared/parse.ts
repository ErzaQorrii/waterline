import type { ParsedIngredient } from "./types";

const HEADER =
  /\b(?:(?:active|inactive|other|full|key)\s+)?(?:ingredients?|ingrédients?|inci(?:\s+list)?|ingredientes|inhaltsstoffe|composition)(?:\s+list)?\s*:/gi;
const MAY_CONTAIN = /(?:\[\s*)?(?:\+\/-|\+\/−|±|may contain|peut contenir|kann enthalten|puede contener)\s*(?:\[\s*\+\/-\s*\])?\s*\]?\s*:?/i;
const NOISE = /(www\.|https?:|made in|\bml\b|fl\.?\s?oz|\bbatch\b|\blot\b|\bexp\b)/i;
const SEPARATORS = new Set([",", ";", "•", "·", "●", "▪", "|", "\n", "\r"]);
const PERCENT = /\s*\d+(?:[.,]\d+)?\s*%/g;
const LINE_BULLET = /^\s*(?:[-*–—]|\d+[.)])\s+/gm;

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
  const withoutPercent = display.replace(PERCENT, " ");
  const base = normalize(withoutPercent);
  const outside = normalize(withoutPercent.replace(/\([^)]*\)/g, " "));
  const inside = [...withoutPercent.matchAll(/\(([^)]*)\)/g)].flatMap((m) =>
    (m[1] ?? "").split(/,|\//).map(normalize),
  );
  const slashParts = base.includes("/") ? base.split("/").map(normalize) : [];
  const all = [base, outside, ...inside, ...slashParts].filter((c) => c.length > 1);
  return [...new Set(all)];
}

function prepare(input: string): string {
  let text = input.replace(LINE_BULLET, "\n");
  const commaCount = (text.match(/,/g) ?? []).length;
  if (commaCount >= 2) {
    text = text.replace(/([^,;•·●▪\n])[ \t]*\r?\n[ \t]*(?=[^\s•·●▪])/g, "$1 ");
  }
  return text.replace(HEADER, ",").replace(/\.\s+(?=[A-Za-z([])/g, ", ");
}

export function parseInciList(input: string): ParsedIngredient[] {
  const text = prepare(input);
  const markerIndex = text.search(MAY_CONTAIN);
  const segments =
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
      const key = normalize(display.replace(PERCENT, " "));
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

export const parseIngredients = parseInciList;
