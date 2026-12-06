import { CATALOG } from "./catalog";
import { normalize } from "./parse";
import type { CatalogIngredient, RiskSeverity } from "./types";

export const SEVERITY_RANK: Record<RiskSeverity, number> = { safe: 0, low: 1, moderate: 2, high: 3 };

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface IndexedEntry {
  ingredient: CatalogIngredient;
  terms: string[];
  pattern: RegExp;
}

function buildPattern(terms: string[], mode: CatalogIngredient["matchMode"]): RegExp {
  const body = terms.map(escape).join("|");
  if (mode === "exact") return new RegExp(`^(?:${body})$`);
  if (mode === "fragment") return new RegExp(body);
  return new RegExp(`(?:^|[^a-z0-9])(?:${body})(?:$|[^a-z0-9])`);
}

const INDEX: IndexedEntry[] = CATALOG.map((ingredient) => {
  const terms = [...new Set([ingredient.inciName, ...ingredient.aliases].map(normalize))];
  return { ingredient, terms, pattern: buildPattern(terms, ingredient.matchMode) };
});

const TERM_LOOKUP = new Map<string, CatalogIngredient>();
for (const { ingredient, terms } of INDEX) {
  for (const term of [...terms, normalize(ingredient.displayName)]) {
    if (!TERM_LOOKUP.has(term)) TERM_LOOKUP.set(term, ingredient);
  }
}

export function matchCatalog(candidates: string[]): CatalogIngredient[] {
  const matches = INDEX.filter(({ pattern }) => candidates.some((c) => pattern.test(c))).map((e) => e.ingredient);
  return matches.sort((a, b) => SEVERITY_RANK[b.riskSeverity] - SEVERITY_RANK[a.riskSeverity]);
}

export function lookupTerm(term: string): CatalogIngredient | undefined {
  return TERM_LOOKUP.get(normalize(term));
}

export function containsTerm(candidates: string[], term: string): boolean {
  const normalized = normalize(term);
  if (normalized.length < 2) return false;
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escape(normalized)}(?:$|[^a-z0-9])`);
  return candidates.some((c) => pattern.test(c));
}

export function searchCatalog(query: string, limit = 12): CatalogIngredient[] {
  const q = normalize(query);
  if (!q) return CATALOG.slice(0, limit);
  const scored = INDEX.flatMap(({ ingredient, terms }) => {
    const names = [...terms, normalize(ingredient.displayName)];
    if (names.some((n) => n === q)) return [{ ingredient, score: 0 }];
    if (names.some((n) => n.startsWith(q))) return [{ ingredient, score: 1 }];
    if (names.some((n) => n.includes(q))) return [{ ingredient, score: 2 }];
    return [];
  });
  return scored
    .sort((a, b) => a.score - b.score || a.ingredient.displayName.localeCompare(b.ingredient.displayName))
    .slice(0, limit)
    .map((s) => s.ingredient);
}
