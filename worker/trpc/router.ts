import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getCatalogIngredient } from "../../shared/catalog";
import { PRODUCT_TYPES, guessProductType, slugify } from "../../shared/domain";
import {
  brandInput,
  bulkRowInput,
  presetsInput,
  productInput,
  shelfUpsertInput,
  triggerCreateInput,
} from "../../shared/schemas";
import { searchCatalog } from "../../shared/match";
import { brands, ingredients, productIngredients, products, userProductShelf, userProfiles, userTriggers } from "../db/schema";
import { UpstreamError, getProduct, searchProducts } from "../openbeautyfacts";
import { BrandNotFoundError, createProduct, resolveBrandId, upsertBrand } from "../services/catalog";
import { deviceProcedure, publicProcedure, router } from "./init";

const MAX_BULK_ROWS = 100;

const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof BrandNotFoundError) throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
    if (error instanceof UpstreamError || (error instanceof Error && error.name === "TimeoutError")) {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "Open Beauty Facts is not responding. Try again or paste the ingredients." });
    }
    throw error;
  }
};

const productColumns = {
  id: products.id,
  name: products.name,
  productType: products.productType,
  barcode: products.barcode,
  rawIngredientsText: products.rawIngredientsText,
  sourceType: products.sourceType,
  createdAt: products.createdAt,
  brandId: brands.id,
  brandName: brands.name,
  brandSlug: brands.slug,
};

const brandRouter = router({
  list: publicProcedure
    .input(z.object({ search: z.string().trim().max(80).optional() }).optional())
    .query(async ({ ctx, input }) => {
      const term = input?.search ? `%${slugify(input.search)}%` : null;
      return ctx.db
        .select({
          id: brands.id,
          name: brands.name,
          slug: brands.slug,
          category: brands.category,
          websiteUrl: brands.websiteUrl,
          productCount: count(products.id),
        })
        .from(brands)
        .leftJoin(products, eq(products.brandId, brands.id))
        .where(term ? or(like(brands.slug, term), like(brands.name, `%${input?.search}%`)) : undefined)
        .groupBy(brands.id)
        .orderBy(asc(brands.name))
        .limit(200);
    }),

  bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(100) })).query(async ({ ctx, input }) => {
    const brand = await ctx.db.query.brands.findFirst({ where: eq(brands.slug, input.slug) });
    if (!brand) throw new TRPCError({ code: "NOT_FOUND", message: "Brand not found." });
    const items = await ctx.db
      .select(productColumns)
      .from(products)
      .innerJoin(brands, eq(products.brandId, brands.id))
      .where(eq(products.brandId, brand.id))
      .orderBy(asc(products.name));
    return { brand, products: items };
  }),

  create: deviceProcedure.input(brandInput).mutation(({ ctx, input }) => wrap(() => upsertBrand(ctx.db, input))),
});

const productRouter = router({
  list: publicProcedure
    .input(
      z
        .object({
          search: z.string().trim().max(100).optional(),
          productType: z.enum(PRODUCT_TYPES).optional(),
          limit: z.number().int().min(1).max(100).default(48),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const filters = [];
      if (input?.productType) filters.push(eq(products.productType, input.productType));
      if (input?.search) {
        const term = `%${input.search}%`;
        filters.push(or(like(products.name, term), like(brands.name, term), eq(products.barcode, input.search)));
      }
      return ctx.db
        .select(productColumns)
        .from(products)
        .innerJoin(brands, eq(products.brandId, brands.id))
        .where(filters.length ? and(...filters) : undefined)
        .orderBy(desc(products.createdAt))
        .limit(input?.limit ?? 48);
    }),

  byId: publicProcedure.input(z.object({ id: z.string().min(1).max(80) })).query(async ({ ctx, input }) => {
    const [product] = await ctx.db
      .select({ ...productColumns, createdByUserId: products.createdByUserId })
      .from(products)
      .innerJoin(brands, eq(products.brandId, brands.id))
      .where(eq(products.id, input.id));
    if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found." });
    const linked = await ctx.db
      .select({
        id: ingredients.id,
        displayName: ingredients.displayName,
        inciName: ingredients.inciName,
        riskSeverity: ingredients.riskSeverity,
        ocularRiskCategory: ingredients.ocularRiskCategory,
        positionIndex: productIngredients.positionIndex,
      })
      .from(productIngredients)
      .innerJoin(ingredients, eq(productIngredients.ingredientId, ingredients.id))
      .where(eq(productIngredients.productId, input.id))
      .orderBy(asc(productIngredients.positionIndex));
    const { createdByUserId, ...rest } = product;
    return { ...rest, ingredients: linked, isOwner: Boolean(ctx.deviceId && createdByUserId === ctx.deviceId) };
  }),

  create: deviceProcedure.input(productInput).mutation(({ ctx, input }) =>
    wrap(async () => {
      const brandId = await resolveBrandId(ctx.db, input.brand);
      return createProduct(ctx.db, { ...input, brandId }, ctx.deviceId);
    }),
  ),

  bulkCreate: deviceProcedure
    .input(z.object({ rows: z.array(bulkRowInput).min(1).max(MAX_BULK_ROWS) }))
    .mutation(async ({ ctx, input }) => {
      const results: { index: number; status: "created" | "duplicate" | "error"; productId?: string; message?: string }[] = [];
      const brandIds = new Map<string, string>();
      for (const [index, row] of input.rows.entries()) {
        try {
          const key = slugify(row.brand);
          let brandId = brandIds.get(key);
          if (!brandId) {
            brandId = (await upsertBrand(ctx.db, { name: row.brand })).brand.id;
            brandIds.set(key, brandId);
          }
          const result = await createProduct(
            ctx.db,
            {
              brandId,
              name: row.name,
              productType: row.productType ?? guessProductType(row.name),
              barcode: row.barcode,
              rawIngredientsText: row.ingredients,
              sourceType: "bulk_import",
            },
            ctx.deviceId,
          );
          results.push({ index, ...result });
        } catch (error) {
          results.push({ index, status: "error", message: error instanceof Error ? error.message : "Could not import." });
        }
      }
      return { results };
    }),

  remove: deviceProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    const deleted = await ctx.db
      .delete(products)
      .where(and(eq(products.id, input.id), eq(products.createdByUserId, ctx.deviceId)))
      .returning({ id: products.id });
    if (deleted.length === 0) throw new TRPCError({ code: "FORBIDDEN", message: "You can only delete products you added." });
    return { ok: true };
  }),
});

const importRouter = router({
  searchOpenBeautyFacts: publicProcedure
    .input(z.object({ query: z.string().trim().min(2).max(100) }))
    .query(({ ctx, input }) =>
      wrap(async () => {
        const isBarcode = /^\d{8,14}$/.test(input.query);
        const found = isBarcode
          ? [await getProduct(input.query, ctx)].filter((p) => p !== null)
          : await searchProducts(input.query, ctx);
        const slugs = [...new Set(found.map((p) => slugify(p.brand)).filter(Boolean))];
        const known = slugs.length
          ? await ctx.db.select({ id: brands.id, name: brands.name, slug: brands.slug }).from(brands).where(inArray(brands.slug, slugs))
          : [];
        const bySlug = new Map(known.map((b) => [b.slug, b]));
        return found.map((p) => ({
          ...p,
          productType: guessProductType(p.name, ...p.categories),
          brandMatch: bySlug.get(slugify(p.brand)) ?? null,
        }));
      }),
    ),
});

const ingredientRouter = router({
  search: publicProcedure.input(z.object({ q: z.string().trim().max(80) })).query(({ input }) =>
    searchCatalog(input.q, 10).map((i) => ({
      id: i.id,
      displayName: i.displayName,
      inciName: i.inciName,
      aliases: i.aliases,
      riskSeverity: i.riskSeverity,
      ocularRiskCategory: i.ocularRiskCategory,
    })),
  ),
});

function triggerLabel(row: typeof userTriggers.$inferSelect): string {
  if (row.ingredientId) return getCatalogIngredient(row.ingredientId)?.displayName ?? row.ingredientId;
  return row.family ?? row.rawTerm ?? "Unknown";
}

const profileRouter = router({
  get: deviceProcedure.query(async ({ ctx }) => {
    const [profile, triggers] = await Promise.all([
      ctx.db.query.userProfiles.findFirst({ where: eq(userProfiles.userId, ctx.deviceId) }),
      ctx.db.query.userTriggers.findMany({ where: eq(userTriggers.userId, ctx.deviceId), orderBy: desc(userTriggers.createdAt) }),
    ]);
    return {
      presets: profile?.presets ?? [],
      triggers: triggers.map((t) => ({
        id: t.id,
        kind: t.ingredientId ? ("ingredient" as const) : t.family ? ("family" as const) : ("term" as const),
        ingredientId: t.ingredientId,
        family: t.family,
        rawTerm: t.rawTerm,
        label: triggerLabel(t),
        severity: t.severity,
        notes: t.notes,
      })),
    };
  }),

  setPresets: deviceProcedure.input(presetsInput).mutation(async ({ ctx, input }) => {
    const presets = [...new Set(input.presets)];
    await ctx.db
      .insert(userProfiles)
      .values({ userId: ctx.deviceId, presets, updatedAt: new Date() })
      .onConflictDoUpdate({ target: userProfiles.userId, set: { presets, updatedAt: new Date() } });
    return { presets };
  }),

  addTrigger: deviceProcedure.input(triggerCreateInput).mutation(async ({ ctx, input }) => {
    const { target } = input;
    if (target.kind === "ingredient" && !getCatalogIngredient(target.ingredientId)) {
      const exists = await ctx.db.query.ingredients.findFirst({ columns: { id: true }, where: eq(ingredients.id, target.ingredientId) });
      if (!exists) throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown ingredient." });
    }
    const duplicate = await ctx.db.query.userTriggers.findFirst({
      columns: { id: true },
      where: and(
        eq(userTriggers.userId, ctx.deviceId),
        target.kind === "ingredient"
          ? eq(userTriggers.ingredientId, target.ingredientId)
          : target.kind === "family"
            ? eq(userTriggers.family, target.family)
            : sql`lower(${userTriggers.rawTerm}) = ${target.term.toLowerCase()}`,
      ),
    });
    if (duplicate) return { id: duplicate.id, duplicate: true };
    const id = `trg_${crypto.randomUUID()}`;
    await ctx.db.insert(userTriggers).values({
      id,
      userId: ctx.deviceId,
      ingredientId: target.kind === "ingredient" ? target.ingredientId : null,
      family: target.kind === "family" ? target.family : null,
      rawTerm: target.kind === "term" ? target.term : null,
      severity: input.severity,
      notes: input.notes || null,
    });
    return { id, duplicate: false };
  }),

  removeTrigger: deviceProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    await ctx.db.delete(userTriggers).where(and(eq(userTriggers.id, input.id), eq(userTriggers.userId, ctx.deviceId)));
    return { ok: true };
  }),
});

const shelfRouter = router({
  list: deviceProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        ...productColumns,
        shelfId: userProductShelf.id,
        status: userProductShelf.status,
        reactionSymptoms: userProductShelf.reactionSymptoms,
        notes: userProductShelf.notes,
        updatedAt: userProductShelf.updatedAt,
      })
      .from(userProductShelf)
      .innerJoin(products, eq(userProductShelf.productId, products.id))
      .innerJoin(brands, eq(products.brandId, brands.id))
      .where(eq(userProductShelf.userId, ctx.deviceId))
      .orderBy(desc(userProductShelf.updatedAt)),
  ),

  forProduct: deviceProcedure.input(z.object({ productId: z.string().min(1) })).query(async ({ ctx, input }) => {
    const row = await ctx.db.query.userProductShelf.findFirst({
      where: and(eq(userProductShelf.userId, ctx.deviceId), eq(userProductShelf.productId, input.productId)),
    });
    return row ?? null;
  }),

  upsert: deviceProcedure.input(shelfUpsertInput).mutation(async ({ ctx, input }) => {
    const product = await ctx.db.query.products.findFirst({ columns: { id: true }, where: eq(products.id, input.productId) });
    if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found." });
    const values = {
      status: input.status,
      reactionSymptoms: input.status === "reaction" ? input.reactionSymptoms : [],
      notes: input.notes || null,
      updatedAt: new Date(),
    };
    await ctx.db
      .insert(userProductShelf)
      .values({ id: `shelf_${crypto.randomUUID()}`, userId: ctx.deviceId, productId: input.productId, ...values })
      .onConflictDoUpdate({ target: [userProductShelf.userId, userProductShelf.productId], set: values });
    return { ok: true };
  }),

  remove: deviceProcedure.input(z.object({ productId: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    await ctx.db
      .delete(userProductShelf)
      .where(and(eq(userProductShelf.userId, ctx.deviceId), eq(userProductShelf.productId, input.productId)));
    return { ok: true };
  }),

  insights: deviceProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db
      .select({
        status: userProductShelf.status,
        productId: userProductShelf.productId,
        ingredientId: ingredients.id,
        displayName: ingredients.displayName,
        riskSeverity: ingredients.riskSeverity,
        ocularRiskCategory: ingredients.ocularRiskCategory,
      })
      .from(userProductShelf)
      .innerJoin(productIngredients, eq(productIngredients.productId, userProductShelf.productId))
      .innerJoin(ingredients, eq(productIngredients.ingredientId, ingredients.id))
      .where(and(eq(userProductShelf.userId, ctx.deviceId), inArray(userProductShelf.status, ["reaction", "safe"])));

    const reactionProducts = new Set(rows.filter((r) => r.status === "reaction").map((r) => r.productId));
    const safeIngredients = new Set(rows.filter((r) => r.status === "safe").map((r) => r.ingredientId));
    const tally = new Map<string, { row: (typeof rows)[number]; products: Set<string> }>();
    for (const row of rows) {
      if (row.status !== "reaction" || safeIngredients.has(row.ingredientId)) continue;
      const entry = tally.get(row.ingredientId) ?? { row, products: new Set<string>() };
      entry.products.add(row.productId);
      tally.set(row.ingredientId, entry);
    }
    const rank = { high: 3, moderate: 2, low: 1, safe: 0 } as const;
    const suspects = [...tally.values()]
      .map(({ row, products: p }) => ({
        ingredientId: row.ingredientId,
        displayName: row.displayName,
        riskSeverity: row.riskSeverity,
        ocularRiskCategory: row.ocularRiskCategory,
        reactionCount: p.size,
      }))
      .filter((s) => reactionProducts.size < 2 || s.reactionCount >= 2 || (s.riskSeverity !== null && s.riskSeverity !== "safe"))
      .sort(
        (a, b) =>
          b.reactionCount - a.reactionCount ||
          (b.riskSeverity ? rank[b.riskSeverity] : 0) - (a.riskSeverity ? rank[a.riskSeverity] : 0) ||
          a.displayName.localeCompare(b.displayName),
      )
      .slice(0, 12);
    return {
      reactionProducts: reactionProducts.size,
      safeProducts: new Set(rows.filter((r) => r.status === "safe").map((r) => r.productId)).size,
      suspects,
    };
  }),
});

export const appRouter = router({
  brand: brandRouter,
  product: productRouter,
  import: importRouter,
  ingredient: ingredientRouter,
  profile: profileRouter,
  shelf: shelfRouter,
});

export type AppRouter = typeof appRouter;
