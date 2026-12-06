import { and, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { primaryIngredientFor } from "../../shared/analyze";
import { getCatalogIngredient } from "../../shared/catalog";
import { slugify, type BrandCategory, type ProductType, type SourceType } from "../../shared/domain";
import type { ProductInput } from "../../shared/schemas";
import { normalize, parseInciList } from "../../shared/parse";
import { brands, ingredients, productIngredients, products } from "../db/schema";
import type { Db } from "../trpc/init";

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

export class BrandNotFoundError extends Error {}

export async function upsertBrand(
  db: Db,
  input: { name: string; category?: BrandCategory; websiteUrl?: string },
): Promise<{ brand: typeof brands.$inferSelect; existed: boolean }> {
  const slug = slugify(input.name);
  if (!slug) throw new BrandNotFoundError("Brand name needs at least one letter or number.");
  const existing = await db.query.brands.findFirst({ where: eq(brands.slug, slug) });
  if (existing) return { brand: existing, existed: true };
  await db
    .insert(brands)
    .values({ id: `brand_${crypto.randomUUID()}`, name: input.name.trim(), slug, category: input.category ?? "both", websiteUrl: input.websiteUrl })
    .onConflictDoNothing({ target: brands.slug });
  const created = await db.query.brands.findFirst({ where: eq(brands.slug, slug) });
  if (!created) throw new Error("Brand could not be created.");
  return { brand: created, existed: false };
}

interface ResolvedIngredient {
  id: string;
  inciName: string;
  displayName: string;
  catalog: boolean;
}

export function resolveIngredients(rawText: string): { resolved: ResolvedIngredient[]; positions: Map<string, number> } {
  const positions = new Map<string, number>();
  const resolved = new Map<string, ResolvedIngredient>();
  for (const item of parseInciList(rawText)) {
    const known = primaryIngredientFor(item.candidates);
    let entry: ResolvedIngredient;
    if (known) {
      entry = { id: known.id, inciName: known.inciName, displayName: known.displayName, catalog: true };
    } else {
      const inciName = normalize(item.display.replace(/\s*\d+(?:[.,]\d+)?\s*%/g, " "));
      const slug = slugify(inciName).slice(0, 72) || "unnamed";
      entry = { id: `inci_${slug}`, inciName, displayName: item.display, catalog: false };
    }
    if (!positions.has(entry.id)) positions.set(entry.id, item.position);
    resolved.set(entry.id, entry);
  }
  return { resolved: [...resolved.values()], positions };
}

function ingredientRows(resolved: ResolvedIngredient[]) {
  return resolved.map((r) => {
    const c = r.catalog ? getCatalogIngredient(r.id) : undefined;
    return {
      id: r.id,
      inciName: r.inciName,
      displayName: r.displayName,
      aliases: c?.aliases ?? [],
      families: c?.families ?? [],
      ocularRiskCategory: c?.ocularRiskCategory ?? null,
      riskSeverity: c?.riskSeverity ?? null,
      summary: c?.summary ?? null,
      description: c?.description ?? null,
    };
  });
}

export type CreateProductResult =
  | { status: "created"; productId: string }
  | { status: "duplicate"; productId: string };

export async function createProduct(
  db: Db,
  input: {
    brandId: string;
    name: string;
    productType: ProductType;
    barcode?: string;
    rawIngredientsText: string;
    sourceType: SourceType;
  },
  userId: string | null,
): Promise<CreateProductResult> {
  const nameKey = slugify(input.name);
  const existing = await db.query.products.findFirst({
    columns: { id: true },
    where: input.barcode
      ? sql`${products.barcode} = ${input.barcode} or (${products.brandId} = ${input.brandId} and ${products.nameKey} = ${nameKey})`
      : and(eq(products.brandId, input.brandId), eq(products.nameKey, nameKey)),
  });
  if (existing) return { status: "duplicate", productId: existing.id };

  const productId = `prod_${crypto.randomUUID()}`;
  const { resolved, positions } = resolveIngredients(input.rawIngredientsText);
  const statements: BatchItem<"sqlite">[] = [];

  for (const rows of chunk(ingredientRows(resolved), 10)) {
    statements.push(db.insert(ingredients).values(rows).onConflictDoNothing());
  }
  statements.push(
    db.insert(products).values({
      id: productId,
      brandId: input.brandId,
      name: input.name.trim(),
      nameKey,
      productType: input.productType,
      barcode: input.barcode ?? null,
      rawIngredientsText: input.rawIngredientsText.trim(),
      sourceType: input.sourceType,
      createdByUserId: userId,
    }),
  );

  const links = resolved.map((r) => ({ productId, ingredientId: r.id, positionIndex: positions.get(r.id) ?? 0 }));
  for (const rows of chunk(links, 30)) {
    statements.push(db.insert(productIngredients).values(rows).onConflictDoNothing());
  }

  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
  return { status: "created", productId };
}

export async function resolveBrandId(db: Db, brand: ProductInput["brand"]): Promise<string> {
  if ("id" in brand) {
    const found = await db.query.brands.findFirst({ columns: { id: true }, where: eq(brands.id, brand.id) });
    if (!found) throw new BrandNotFoundError("That brand no longer exists.");
    return found.id;
  }
  return (await upsertBrand(db, brand)).brand.id;
}
