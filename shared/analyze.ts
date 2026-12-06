import { containsTerm, lookupTerm, matchCatalog } from "./match";
import { normalize, parseInciList } from "./parse";
import { PRESETS_BY_ID } from "./presets";
import {
  OCULAR_CATEGORIES,
  type AnalysisResult,
  type AnalyzeOptions,
  type AnalyzedIngredient,
  type CatalogIngredient,
  type Finding,
  type FlagSeverity,
  type OcularRiskCategory,
  type PresetId,
  type TriggerInput,
  type UsageArea,
  type Verdict,
} from "./types";

const SEVERITY_BASE: Record<FlagSeverity, number> = { low: 4, moderate: 15, high: 32 };
const CONTEXT_FACTOR: Record<UsageArea, number> = { eye: 1.25, face: 1, "rinse-off": 0.6 };
const PRESET_BOOST = 1.6;
const PERSONAL_FLOOR = 40;

const HEADLINES: Record<Verdict, string> = {
  avoid: "Contains something on your trigger list.",
  high: "High potential to irritate eyes or trigger allergy.",
  caution: "A few ingredients can bother sensitive eyes.",
  low: "Nothing significant flagged for the eye area.",
};

export function positionFactor(position: number, mayContain: boolean): number {
  if (mayContain) return 0.5;
  if (position < 5) return 1;
  if (position < 10) return 0.85;
  if (position < 20) return 0.7;
  return 0.55;
}

export function toScore(totalWeight: number): number {
  return Math.round(100 * (1 - Math.exp(-totalWeight / 50)));
}

interface ResolvedTriggers {
  ingredientIds: Map<string, string>;
  families: Map<string, string>;
  terms: { term: string; label: string }[];
}

function resolveTriggers(triggers: TriggerInput[]): ResolvedTriggers {
  const resolved: ResolvedTriggers = { ingredientIds: new Map(), families: new Map(), terms: [] };
  for (const trigger of triggers) {
    if (trigger.kind === "ingredient") {
      resolved.ingredientIds.set(trigger.ingredientId, trigger.label ?? trigger.ingredientId);
    } else if (trigger.kind === "family") {
      resolved.families.set(trigger.family, trigger.label ?? trigger.family);
    } else {
      const known = lookupTerm(trigger.term);
      if (known) resolved.ingredientIds.set(known.id, trigger.label ?? trigger.term);
      else resolved.terms.push({ term: trigger.term, label: trigger.label ?? trigger.term });
    }
  }
  return resolved;
}

function personalMatch(
  matches: CatalogIngredient[],
  candidates: string[],
  triggers: ResolvedTriggers,
): string | undefined {
  for (const m of matches) {
    const byId = triggers.ingredientIds.get(m.id);
    if (byId) return byId;
    for (const family of m.families) {
      const byFamily = triggers.families.get(family);
      if (byFamily) return byFamily;
    }
  }
  return triggers.terms.find((t) => containsTerm(candidates, t.term))?.label;
}

function presetsFor(ingredient: CatalogIngredient, active: PresetId[]): PresetId[] {
  return active.filter((id) => {
    const preset = PRESETS_BY_ID.get(id);
    if (!preset) return false;
    return (
      (ingredient.ocularRiskCategory !== null && preset.categories.includes(ingredient.ocularRiskCategory)) ||
      ingredient.families.some((f) => preset.families.includes(f))
    );
  });
}

function verdictFor(score: number, findings: Finding[]): Verdict {
  if (findings.some((f) => f.personal)) return "avoid";
  const firm = findings.filter((f) => !f.mayContain);
  if (firm.some((f) => f.severity === "high")) return "high";
  if (score >= 60) return "high";
  if (score >= 40 || firm.some((f) => f.severity === "moderate")) return "caution";
  return "low";
}

export function analyze({ ingredients, context, triggers = [], presets = [] }: AnalyzeOptions): AnalysisResult {
  const parsed = parseInciList(ingredients);
  const resolved = resolveTriggers(triggers);
  const findings = new Map<string, Finding>();
  const factor = (position: number, mayContain: boolean, category: OcularRiskCategory | null) =>
    positionFactor(position, mayContain) * (category === "prostaglandin_analog" ? CONTEXT_FACTOR.eye : CONTEXT_FACTOR[context]);

  const analyzed: AnalyzedIngredient[] = parsed.map((item) => {
    const matches = matchCatalog(item.candidates);
    const primary = matches[0];
    const personalLabel = personalMatch(matches, item.candidates, resolved);
    const risky = matches.filter((m) => m.riskSeverity !== "safe");

    for (const m of risky) {
      if (findings.has(m.id)) continue;
      const severity = m.riskSeverity as FlagSeverity;
      const matchedPresets = presetsFor(m, presets);
      let weight = SEVERITY_BASE[severity] * factor(item.position, item.mayContain, m.ocularRiskCategory);
      if (matchedPresets.length > 0) weight *= PRESET_BOOST;
      if (personalLabel) weight = Math.max(weight, PERSONAL_FLOOR);
      findings.set(m.id, {
        key: m.id,
        ingredientId: m.id,
        name: m.displayName,
        matchedAs: item.display,
        position: item.position,
        mayContain: item.mayContain,
        category: m.ocularRiskCategory,
        severity,
        families: m.families,
        personal: Boolean(personalLabel),
        personalLabel,
        presets: matchedPresets,
        weight: Math.round(weight * 10) / 10,
        summary: m.summary,
        description: m.description,
        regulatory: m.regulatory,
      });
    }

    if (personalLabel && risky.length === 0) {
      const key = `personal:${normalize(item.display)}`;
      if (!findings.has(key)) {
        findings.set(key, {
          key,
          ingredientId: primary?.id ?? null,
          name: primary?.displayName ?? item.display,
          matchedAs: item.display,
          position: item.position,
          mayContain: item.mayContain,
          category: null,
          severity: "moderate",
          families: primary?.families ?? [],
          personal: true,
          personalLabel,
          presets: [],
          weight: PERSONAL_FLOOR,
          summary: primary?.summary ?? "Not in the Waterline risk list.",
          description: "You marked this as one of your personal triggers.",
        });
      }
    }

    return {
      display: item.display,
      position: item.position,
      mayContain: item.mayContain,
      ingredientId: primary?.id ?? null,
      riskSeverity: primary?.riskSeverity ?? null,
      category: risky[0]?.ocularRiskCategory ?? null,
      personal: Boolean(personalLabel),
    };
  });

  const sorted = [...findings.values()].sort(
    (a, b) => Number(b.personal) - Number(a.personal) || b.weight - a.weight || a.position - b.position,
  );
  const score = toScore(sorted.reduce((sum, f) => sum + f.weight, 0));
  const verdict = verdictFor(score, sorted);

  const categoryCounts = Object.fromEntries(OCULAR_CATEGORIES.map((c) => [c, 0])) as Record<OcularRiskCategory, number>;
  for (const f of sorted) if (f.category) categoryCounts[f.category] += 1;

  const notes: string[] = [];
  if (parsed.length > 0 && parsed.length < 4) {
    notes.push("This ingredient list looks short. Check the packaging in case part of it is missing.");
  }
  if (parsed.length > 0 && context === "eye" && !sorted.some((f) => f.families.includes("fragrance"))) {
    notes.push("No fragrance detected, which is what eye doctors look for first in eye-area products.");
  }
  if (categoryCounts.contact_lens_risk > 0 || sorted.some((f) => f.families.includes("particles"))) {
    notes.push("Contact lens wearers: put lenses in before applying makeup, and close your eyes while applying powders.");
  }

  return {
    score,
    verdict,
    headline: parsed.length === 0 ? "No ingredients found to analyse." : HEADLINES[verdict],
    context,
    ingredientCount: parsed.length,
    findings: sorted,
    ingredients: analyzed,
    categoryCounts,
    notes,
  };
}

export function primaryIngredientFor(candidates: string[]): CatalogIngredient | undefined {
  return matchCatalog(candidates)[0];
}
