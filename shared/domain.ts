import type { UsageArea } from "./types";

export const BRAND_CATEGORIES = ["skincare", "makeup", "both"] as const;
export type BrandCategory = (typeof BRAND_CATEGORIES)[number];

export const PRODUCT_TYPES = [
  "eye_cream",
  "mascara",
  "eyeliner",
  "eyeshadow",
  "concealer",
  "cleanser",
  "serum",
  "other",
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const SOURCE_TYPES = ["manual", "open_beauty_facts", "bulk_import"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const SHELF_STATUSES = ["safe", "reaction", "testing", "wishlist"] as const;
export type ShelfStatus = (typeof SHELF_STATUSES)[number];

export const REACTION_SYMPTOMS = [
  "watery_eyes",
  "stinging",
  "burning",
  "itching",
  "redness",
  "eyelid_swelling",
  "dryness",
  "flaking",
  "blurred_vision",
  "lens_discomfort",
] as const;
export type ReactionSymptom = (typeof REACTION_SYMPTOMS)[number];

export const TRIGGER_SEVERITIES = ["mild", "moderate", "severe"] as const;
export type TriggerSeverity = (typeof TRIGGER_SEVERITIES)[number];

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  eye_cream: "Eye cream",
  mascara: "Mascara",
  eyeliner: "Eyeliner",
  eyeshadow: "Eyeshadow",
  concealer: "Concealer",
  cleanser: "Cleanser",
  serum: "Serum",
  other: "Other",
};

export const PRODUCT_TYPE_AREA: Record<ProductType, UsageArea> = {
  eye_cream: "eye",
  mascara: "eye",
  eyeliner: "eye",
  eyeshadow: "eye",
  concealer: "eye",
  cleanser: "rinse-off",
  serum: "face",
  other: "face",
};

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const PRODUCT_TYPE_PATTERNS: [RegExp, ProductType][] = [
  [/mascara|lash(?!.*serum)/, "mascara"],
  [/eye.?liner|kohl|kajal/, "eyeliner"],
  [/eye.?shadow|shadow|palette/, "eyeshadow"],
  [/eye.?cream|eye.?gel|eye.?balm|under.?eye|eye.?contour|eye.?serum/, "eye_cream"],
  [/concealer/, "concealer"],
  [/cleans|face.?wash|micellar|remover|foam/, "cleanser"],
  [/serum|essence|ampoule/, "serum"],
];

export function guessProductType(...hints: string[]): ProductType {
  const text = hints.join(" ").toLowerCase();
  return PRODUCT_TYPE_PATTERNS.find(([re]) => re.test(text))?.[1] ?? "other";
}
