import { z } from "zod";
import {
  BRAND_CATEGORIES,
  PRODUCT_TYPES,
  REACTION_SYMPTOMS,
  SHELF_STATUSES,
  SOURCE_TYPES,
  TRIGGER_SEVERITIES,
} from "./domain";
import { INGREDIENT_FAMILIES, PRESET_IDS, USAGE_AREAS } from "./types";

const barcode = z
  .string()
  .trim()
  .regex(/^\d{8,14}$/, "Barcodes are 8 to 14 digits.")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const brandInput = z.object({
  name: z.string().trim().min(1, "Brand name is required.").max(80),
  category: z.enum(BRAND_CATEGORIES).default("both"),
  websiteUrl: z
    .string()
    .trim()
    .url("Enter a full URL, like https://example.com")
    .max(200)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export const productInput = z.object({
  brand: z.union([z.object({ id: z.string().min(1) }), brandInput]),
  name: z.string().trim().min(1, "Product name is required.").max(140),
  productType: z.enum(PRODUCT_TYPES).default("other"),
  barcode,
  rawIngredientsText: z.string().trim().min(3, "Add at least one ingredient.").max(8000),
  sourceType: z.enum(SOURCE_TYPES).default("manual"),
});
export type ProductInput = z.input<typeof productInput>;

export const bulkRowInput = z.object({
  brand: z.string().trim().min(1, "Missing brand.").max(80),
  name: z.string().trim().min(1, "Missing product name.").max(140),
  productType: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/[\s-]+/g, "_"))
    .pipe(z.enum(PRODUCT_TYPES))
    .optional()
    .or(z.literal("").transform(() => undefined)),
  barcode,
  ingredients: z.string().trim().min(3, "Missing ingredient list.").max(8000),
});
export type BulkRow = z.output<typeof bulkRowInput>;

export const triggerInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ingredient"), ingredientId: z.string().min(1).max(80) }),
  z.object({ kind: z.literal("family"), family: z.enum(INGREDIENT_FAMILIES) }),
  z.object({ kind: z.literal("term"), term: z.string().trim().min(2).max(80) }),
]);

export const triggerCreateInput = z.object({
  target: triggerInput,
  severity: z.enum(TRIGGER_SEVERITIES).default("moderate"),
  notes: z.string().trim().max(400).optional(),
});

export const presetsInput = z.object({ presets: z.array(z.enum(PRESET_IDS)).max(PRESET_IDS.length) });

export const usageAreaInput = z.enum(USAGE_AREAS);

export const shelfUpsertInput = z.object({
  productId: z.string().min(1),
  status: z.enum(SHELF_STATUSES),
  reactionSymptoms: z.array(z.enum(REACTION_SYMPTOMS)).max(REACTION_SYMPTOMS.length).default([]),
  notes: z.string().trim().max(1000).optional(),
});
