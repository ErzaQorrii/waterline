import type { Category, Concern, Severity, UsageArea, Verdict } from "../../shared/types";

export const SEVERITY_LABEL: Record<Severity, string> = { 1: "Mild", 2: "Moderate", 3: "High" };

export const SEVERITY_TONE: Record<Severity, { text: string; bg: string }> = {
  1: { text: "text-low", bg: "bg-low-soft" },
  2: { text: "text-mid", bg: "bg-mid-soft" },
  3: { text: "text-high", bg: "bg-high-soft" },
};

export const VERDICT_META: Record<Verdict, { label: string; text: string; bg: string }> = {
  low: { label: "Low concern", text: "text-low", bg: "bg-low-soft" },
  caution: { label: "Use with care", text: "text-mid", bg: "bg-mid-soft" },
  high: { label: "High concern", text: "text-high", bg: "bg-high-soft" },
  avoid: { label: "Avoid", text: "text-high", bg: "bg-high-soft" },
};

export const CONCERN_LABEL: Record<Concern, string> = {
  allergen: "Allergen",
  irritant: "Irritant",
  "allergen-irritant": "Allergen and irritant",
  mechanical: "Physical irritant",
  pharmacological: "Drug-like effect",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  preservative: "Preservative",
  fragrance: "Fragrance",
  botanical: "Botanical",
  active: "Active",
  surfactant: "Cleanser",
  solvent: "Solvent",
  "uv-filter": "UV filter",
  colorant: "Colorant",
  particle: "Particle",
  adhesive: "Adhesive",
  "lash-growth": "Lash growth",
  dye: "Dye",
  emollient: "Emollient",
};

export const USAGE_OPTIONS: { id: UsageArea; label: string; hint: string }[] = [
  { id: "eye", label: "Eye area", hint: "Mascara, liner, shadow, eye cream, remover" },
  { id: "face", label: "Face", hint: "Moisturiser, foundation, sunscreen, serum" },
  { id: "rinse-off", label: "Rinse-off", hint: "Cleanser, face wash, shampoo" },
];

export const SAMPLE_INGREDIENTS =
  "Aqua (Water), Paraffin, Cera Alba (Beeswax), Acacia Senegal Gum, Glyceryl Stearate, Propylene Glycol, Shellac, Cocamidopropyl Betaine, Phenoxyethanol, Methylparaben, Parfum (Fragrance), Linalool, Limonene, Polyethylene Terephthalate, [+/- CI 77499 (Iron Oxides), CI 75470 (Carmine), CI 77019 (Mica)]";
