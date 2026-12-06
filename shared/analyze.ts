import { RULES } from "./ingredients";
import { parseIngredients } from "./parse";
import type {
  AnalysisResult,
  AnalyzeRequest,
  AnalyzedIngredient,
  Finding,
  IngredientRule,
  Severity,
  UsageArea,
  Verdict,
} from "./types";

const SEVERITY_BASE: Record<Severity, number> = { 1: 6, 2: 15, 3: 32 };

const CONTEXT_FACTOR: Record<UsageArea, number> = { eye: 1.25, face: 1, "rinse-off": 0.6 };

const PERSONAL_FLOOR = 40;

const HEADLINES: Record<Verdict, string> = {
  avoid: "Contains something on your sensitivity list.",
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

function contextFactor(rule: IngredientRule, context: UsageArea): number {
  if (rule.concern === "pharmacological") return CONTEXT_FACTOR.eye;
  return CONTEXT_FACTOR[context];
}

export function toScore(totalWeight: number): number {
  return Math.round(100 * (1 - Math.exp(-totalWeight / 50)));
}

function verdictFor(score: number, findings: Finding[]): Verdict {
  if (findings.some((f) => f.personal)) return "avoid";
  if (findings.some((f) => f.severity === 3 && !f.mayContain)) return "high";
  if (score >= 45) return "high";
  if (score >= 25 || findings.some((f) => f.severity >= 2 && !f.mayContain)) return "caution";
  return "low";
}

function matchRules(candidates: string[]): IngredientRule[] {
  return RULES.filter((rule) => rule.match.some((re) => candidates.some((c) => re.test(c))));
}

export function analyze({ ingredients, context, sensitivities }: AnalyzeRequest): AnalysisResult {
  const parsed = parseIngredients(ingredients);
  const sensitivitySet = new Set(sensitivities);
  const findingsById = new Map<string, Finding>();

  const analyzed: AnalyzedIngredient[] = parsed.map((ingredient) => {
    const rules = matchRules(ingredient.candidates);
    let personalHit = false;

    for (const rule of rules) {
      const personal = rule.groups?.some((g) => sensitivitySet.has(g)) ?? false;
      personalHit ||= personal;
      if (findingsById.has(rule.id)) continue;

      const raw =
        SEVERITY_BASE[rule.severity] *
        positionFactor(ingredient.position, ingredient.mayContain) *
        contextFactor(rule, context);

      findingsById.set(rule.id, {
        ruleId: rule.id,
        name: rule.name,
        matchedAs: ingredient.display,
        position: ingredient.position,
        mayContain: ingredient.mayContain,
        category: rule.category,
        concern: rule.concern,
        severity: rule.severity,
        personal,
        weight: Math.round((personal ? Math.max(raw, PERSONAL_FLOOR) : raw) * 10) / 10,
        summary: rule.summary,
        eyeNote: rule.eyeNote,
        regulatory: rule.regulatory,
      });
    }

    const topSeverity = rules.reduce<Severity | undefined>(
      (max, r) => (max === undefined || r.severity > max ? r.severity : max),
      undefined,
    );

    return {
      display: ingredient.display,
      position: ingredient.position,
      mayContain: ingredient.mayContain,
      ruleIds: rules.map((r) => r.id),
      severity: topSeverity,
      personal: personalHit,
    };
  });

  const findings = [...findingsById.values()].sort(
    (a, b) => Number(b.personal) - Number(a.personal) || b.weight - a.weight || a.position - b.position,
  );

  const score = toScore(findings.reduce((sum, f) => sum + f.weight, 0));
  const verdict = verdictFor(score, findings);

  const notes: string[] = [];
  if (parsed.length > 0 && parsed.length < 4) {
    notes.push("This ingredient list looks short. Check the packaging in case part of it is missing.");
  }
  if (parsed.length > 0 && context === "eye" && !findings.some((f) => f.category === "fragrance")) {
    notes.push("No fragrance detected, which is what eye doctors look for first in eye-area products.");
  }
  if (findings.some((f) => f.category === "particle")) {
    notes.push("Contact lens wearers: put lenses in before applying powders or glitter, and close your eyes while you do it.");
  }

  return {
    score,
    verdict,
    headline: parsed.length === 0 ? "No ingredients found to analyse." : HEADLINES[verdict],
    context,
    ingredientCount: parsed.length,
    findings,
    ingredients: analyzed,
    notes,
  };
}
