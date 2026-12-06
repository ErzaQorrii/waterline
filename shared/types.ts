export type Severity = 1 | 2 | 3;

export type Concern =
  | "allergen"
  | "irritant"
  | "allergen-irritant"
  | "mechanical"
  | "pharmacological";

export type Category =
  | "preservative"
  | "fragrance"
  | "botanical"
  | "active"
  | "surfactant"
  | "solvent"
  | "uv-filter"
  | "colorant"
  | "particle"
  | "adhesive"
  | "lash-growth"
  | "dye"
  | "emollient";

export type SensitivityGroup =
  | "fragrance"
  | "isothiazolinones"
  | "formaldehyde"
  | "lanolin"
  | "metals"
  | "carmine"
  | "latex"
  | "ppd"
  | "acrylates"
  | "compositae"
  | "propolis"
  | "betaines"
  | "parabens"
  | "colophony"
  | "retinoids"
  | "acids"
  | "sunscreen-filters"
  | "essential-oils";

export type UsageArea = "eye" | "face" | "rinse-off";

export type Verdict = "low" | "caution" | "high" | "avoid";

export interface IngredientRule {
  id: string;
  name: string;
  match: RegExp[];
  category: Category;
  concern: Concern;
  severity: Severity;
  groups?: SensitivityGroup[];
  summary: string;
  eyeNote: string;
  regulatory?: string;
}

export type PublicRule = Omit<IngredientRule, "match">;

export interface ParsedIngredient {
  display: string;
  candidates: string[];
  position: number;
  mayContain: boolean;
}

export interface Finding {
  ruleId: string;
  name: string;
  matchedAs: string;
  position: number;
  mayContain: boolean;
  category: Category;
  concern: Concern;
  severity: Severity;
  personal: boolean;
  weight: number;
  summary: string;
  eyeNote: string;
  regulatory?: string;
}

export interface AnalyzedIngredient {
  display: string;
  position: number;
  mayContain: boolean;
  ruleIds: string[];
  severity?: Severity;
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
  notes: string[];
}

export interface AnalyzeRequest {
  ingredients: string;
  context: UsageArea;
  sensitivities: SensitivityGroup[];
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
