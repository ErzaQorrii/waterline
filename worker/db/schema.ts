import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type {
  IngredientFamily,
  OcularRiskCategory,
  PresetId,
  RiskSeverity,
} from "../../shared/types";
import type {
  BrandCategory,
  ProductType,
  ReactionSymptom,
  ShelfStatus,
  SourceType,
  TriggerSeverity,
} from "../../shared/domain";

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`);

export const brands = sqliteTable("brands", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  category: text("category").$type<BrandCategory>().notNull().default("both"),
  websiteUrl: text("website_url"),
  createdAt: createdAt(),
});

export const products = sqliteTable(
  "products",
  {
    id: text("id").primaryKey(),
    brandId: text("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    productType: text("product_type").$type<ProductType>().notNull().default("other"),
    barcode: text("barcode"),
    rawIngredientsText: text("raw_ingredients_text").notNull(),
    sourceType: text("source_type").$type<SourceType>().notNull().default("manual"),
    createdByUserId: text("created_by_user_id"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("products_brand_name_key").on(t.brandId, t.nameKey),
    uniqueIndex("products_barcode_key").on(t.barcode).where(sql`${t.barcode} is not null`),
    index("products_type_idx").on(t.productType),
  ],
);

export const ingredients = sqliteTable("ingredients", {
  id: text("id").primaryKey(),
  inciName: text("inci_name").notNull().unique(),
  displayName: text("display_name").notNull(),
  aliases: text("aliases", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  families: text("families", { mode: "json" }).$type<IngredientFamily[]>().notNull().default(sql`'[]'`),
  ocularRiskCategory: text("ocular_risk_category").$type<OcularRiskCategory>(),
  riskSeverity: text("risk_severity").$type<RiskSeverity>(),
  summary: text("summary"),
  description: text("description"),
});

export const productIngredients = sqliteTable(
  "product_ingredients",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    ingredientId: text("ingredient_id")
      .notNull()
      .references(() => ingredients.id),
    positionIndex: integer("position_index").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.ingredientId] }), index("pi_ingredient_idx").on(t.ingredientId)],
);

export const userProfiles = sqliteTable("user_profiles", {
  userId: text("user_id").primaryKey(),
  presets: text("presets", { mode: "json" }).$type<PresetId[]>().notNull().default(sql`'[]'`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const userTriggers = sqliteTable(
  "user_triggers",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    ingredientId: text("ingredient_id").references(() => ingredients.id),
    family: text("family").$type<IngredientFamily>(),
    rawTerm: text("raw_term"),
    severity: text("severity").$type<TriggerSeverity>().notNull().default("moderate"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("triggers_user_idx").on(t.userId)],
);

export const userProductShelf = sqliteTable(
  "user_product_shelf",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    status: text("status").$type<ShelfStatus>().notNull(),
    reactionSymptoms: text("reaction_symptoms", { mode: "json" }).$type<ReactionSymptom[]>().notNull().default(sql`'[]'`),
    notes: text("notes"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("shelf_user_product_key").on(t.userId, t.productId), index("shelf_user_idx").on(t.userId)],
);
