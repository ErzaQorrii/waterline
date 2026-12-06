export const OCULAR_CATEGORIES = [
  "sting_migration",
  "gland_tear_disruption",
  "prostaglandin_analog",
  "contact_lens_risk",
  "known_allergen",
] as const;
export type OcularRiskCategory = (typeof OCULAR_CATEGORIES)[number];

export const RISK_SEVERITIES = ["high", "moderate", "low", "safe"] as const;
export type RiskSeverity = (typeof RISK_SEVERITIES)[number];
export type FlagSeverity = Exclude<RiskSeverity, "safe">;

export const INGREDIENT_FAMILIES = [
  "fragrance",
  "essential-oils",
  "isothiazolinones",
  "formaldehyde",
  "parabens",
  "lanolin",
  "metals",
  "carmine",
  "latex",
  "acrylates",
  "colophony",
  "ppd",
  "compositae",
  "propolis",
  "betaines",
  "retinoids",
  "acids",
  "sunscreen-filters",
  "silicones",
  "waxes",
  "alcohols",
  "film-formers",
  "particles",
  "prostaglandins",
  "sulfates",
  "quats",
] as const;
export type IngredientFamily = (typeof INGREDIENT_FAMILIES)[number];

export const USAGE_AREAS = ["eye", "face", "rinse-off"] as const;
export type UsageArea = (typeof USAGE_AREAS)[number];

export const PRESET_IDS = ["contact-lens", "fragrance-sensitive", "lash-line-dry-eye"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export type Verdict = "low" | "caution" | "high" | "avoid";

export interface CatalogIngredient {
  id: string;
  inciName: string;
  displayName: string;
  aliases: string[];
  ocularRiskCategory: OcularRiskCategory | null;
  riskSeverity: RiskSeverity;
  families: IngredientFamily[];
  summary: string;
  description: string;
  regulatory?: string;
  matchMode: "word" | "exact" | "fragment";
}

export type TriggerInput =
  | { kind: "ingredient"; ingredientId: string; label?: string }
  | { kind: "family"; family: IngredientFamily; label?: string }
  | { kind: "term"; term: string; label?: string };

export interface ParsedIngredient {
  display: string;
  candidates: string[];
  position: number;
  mayContain: boolean;
}

export interface Finding {
  key: string;
  ingredientId: string | null;
  name: string;
  matchedAs: string;
  position: number;
  mayContain: boolean;
  category: OcularRiskCategory | null;
  severity: FlagSeverity;
  families: IngredientFamily[];
  personal: boolean;
  personalLabel?: string;
  presets: PresetId[];
  weight: number;
  summary: string;
  description: string;
  regulatory?: string;
}

export interface AnalyzedIngredient {
  display: string;
  position: number;
  mayContain: boolean;
  ingredientId: string | null;
  riskSeverity: RiskSeverity | null;
  category: OcularRiskCategory | null;
  personal: boolean;
}

export interface AnalysisResult {
  score: number;
  verdict: Verdict;
  headline: string;
  context: UsageArea;
  ingredientCount: number;
  findings: Finding[];
  ingredients: AnalyzedIngredient[];
  categoryCounts: Record<OcularRiskCategory, number>;
  notes: string[];
}

export interface AnalyzeOptions {
  ingredients: string;
  context: UsageArea;
  triggers?: TriggerInput[];
  presets?: PresetId[];
}

export interface ProductSummary {
  code: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  ingredientsText: string;
  suggestedContext: UsageArea;
  categories: string[];
}
