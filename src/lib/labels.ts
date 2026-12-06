import { ApertureIcon, DropIcon, EyeClosedIcon, FlaskIcon, WarningDiamondIcon, type Icon } from "@phosphor-icons/react";
import type { ReactionSymptom, ShelfStatus, TriggerSeverity } from "../../shared/domain";
import type { IngredientFamily, OcularRiskCategory, RiskSeverity, UsageArea, Verdict } from "../../shared/types";

export interface Tone {
  text: string;
  bg: string;
}

export const SEVERITY_META: Record<RiskSeverity, Tone & { label: string }> = {
  high: { label: "High", text: "text-high", bg: "bg-high-soft" },
  moderate: { label: "Moderate", text: "text-mid", bg: "bg-mid-soft" },
  low: { label: "Mild", text: "text-accent", bg: "bg-accent-soft" },
  safe: { label: "No concern", text: "text-low", bg: "bg-low-soft" },
};

export const VERDICT_META: Record<Verdict, Tone & { label: string }> = {
  low: { label: "Low concern", text: "text-low", bg: "bg-low-soft" },
  caution: { label: "Use with care", text: "text-mid", bg: "bg-mid-soft" },
  high: { label: "High concern", text: "text-high", bg: "bg-high-soft" },
  avoid: { label: "Avoid", text: "text-high", bg: "bg-high-soft" },
};

export const CATEGORY_META: Record<OcularRiskCategory, { label: string; short: string; icon: Icon }> = {
  sting_migration: {
    label: "Stinging and migration",
    short: "Travels into the eye and stings or makes it water.",
    icon: DropIcon,
  },
  gland_tear_disruption: {
    label: "Lash line and tear film",
    short: "Can clog the oil glands of the lid, dry the tear film or blur vision.",
    icon: EyeClosedIcon,
  },
  prostaglandin_analog: {
    label: "Prostaglandin analog",
    short: "Lash-growth actives linked to lid and iris darkening and fat loss around the eye.",
    icon: FlaskIcon,
  },
  contact_lens_risk: {
    label: "Contact lens risk",
    short: "Deposits on soft lenses or gets trapped underneath them.",
    icon: ApertureIcon,
  },
  known_allergen: {
    label: "Known allergen",
    short: "A common cause of allergic eyelid dermatitis.",
    icon: WarningDiamondIcon,
  },
};

export const FAMILY_LABEL: Record<IngredientFamily, string> = {
  fragrance: "Fragrance",
  "essential-oils": "Essential oils",
  isothiazolinones: "MI / MCI",
  formaldehyde: "Formaldehyde releasers",
  parabens: "Parabens",
  lanolin: "Lanolin",
  metals: "Nickel and metals",
  carmine: "Carmine",
  latex: "Latex",
  acrylates: "Acrylates",
  colophony: "Colophony",
  ppd: "PPD dyes",
  compositae: "Daisy family",
  propolis: "Propolis and bee products",
  betaines: "Cocamidopropyl betaine",
  retinoids: "Retinoids",
  acids: "Exfoliating acids",
  "sunscreen-filters": "Chemical sunscreen",
  silicones: "Silicones",
  waxes: "Heavy waxes",
  alcohols: "Drying alcohols",
  "film-formers": "Film formers",
  particles: "Loose particles",
  prostaglandins: "Prostaglandins",
  sulfates: "Sulfates",
  quats: "Quaternary ammonium",
};

export const STATUS_META: Record<ShelfStatus, Tone & { label: string; hint: string }> = {
  safe: { label: "Safe for me", hint: "Used it with no problems.", text: "text-low", bg: "bg-low-soft" },
  reaction: { label: "Reaction", hint: "My eyes reacted to it.", text: "text-high", bg: "bg-high-soft" },
  testing: { label: "Testing", hint: "Patch testing or trying it now.", text: "text-mid", bg: "bg-mid-soft" },
  wishlist: { label: "Wishlist", hint: "Want to try it.", text: "text-accent", bg: "bg-accent-soft" },
};

export const SYMPTOM_LABEL: Record<ReactionSymptom, string> = {
  watery_eyes: "Watery eyes",
  stinging: "Stinging",
  burning: "Burning",
  itching: "Itching",
  redness: "Redness",
  eyelid_swelling: "Eyelid swelling",
  dryness: "Dryness",
  flaking: "Flaky lids",
  blurred_vision: "Blurred vision",
  lens_discomfort: "Lens discomfort",
};

export const TRIGGER_SEVERITY_LABEL: Record<TriggerSeverity, string> = {
  mild: "Mild reaction",
  moderate: "Moderate reaction",
  severe: "Severe reaction",
};

export const USAGE_OPTIONS: { id: UsageArea; label: string; hint: string }[] = [
  { id: "eye", label: "Eye area", hint: "Mascara, liner, shadow, eye cream, remover" },
  { id: "face", label: "Face", hint: "Moisturiser, foundation, sunscreen, serum" },
  { id: "rinse-off", label: "Rinse-off", hint: "Cleanser, face wash, shampoo" },
];

export const SAMPLE_INGREDIENTS =
  "Ingredients: Aqua (Water), Paraffin, Cera Alba (Beeswax), Acacia Senegal Gum, Glyceryl Stearate, Propylene Glycol, Shellac, Cocamidopropyl Betaine, Phenoxyethanol, Methylparaben, Parfum (Fragrance), Linalool, Limonene, Polyethylene Terephthalate. May Contain [+/-]: CI 77499 (Iron Oxides), CI 75470 (Carmine), CI 77019 (Mica)";
