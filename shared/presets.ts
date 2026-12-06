import type { IngredientFamily, OcularRiskCategory, PresetId } from "./types";

export interface Preset {
  id: PresetId;
  label: string;
  description: string;
  categories: OcularRiskCategory[];
  families: IngredientFamily[];
}

export const PRESETS: Preset[] = [
  {
    id: "contact-lens",
    label: "Contact lens wearer",
    description: "Raises film-formers, silicones, loose particles and preservatives that soft lenses absorb.",
    categories: ["contact_lens_risk"],
    families: ["particles", "film-formers", "silicones", "quats"],
  },
  {
    id: "fragrance-sensitive",
    label: "Fragrance-sensitive",
    description: "Raises fragrance, the EU fragrance allergens and essential oils.",
    categories: [],
    families: ["fragrance", "essential-oils"],
  },
  {
    id: "lash-line-dry-eye",
    label: "Lash line and dry eye",
    description: "Raises retinoids, heavy waxes, acids, stinging solvents and lash-growth prostaglandins.",
    categories: ["gland_tear_disruption", "prostaglandin_analog", "sting_migration"],
    families: ["retinoids", "waxes", "acids", "alcohols"],
  },
];

export const PRESETS_BY_ID = new Map(PRESETS.map((p) => [p.id, p]));
