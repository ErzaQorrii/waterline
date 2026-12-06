import { readFileSync } from "node:fs";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "../db/schema";
import { buildSeedStatements } from "../db/seed";
import type { Db } from "./init";
import { appRouter } from "./router";

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";

const MIGRATION = readFileSync(new URL("../../migrations/0000_init.sql", import.meta.url), "utf8")
  .split("--> statement-breakpoint")
  .map((s) => s.trim())
  .filter(Boolean);

let client: Client;
let db: Db;

const caller = (deviceId: string | null = ALICE) => appRouter.createCaller({ db, deviceId, waitUntil: () => {} });

beforeEach(async () => {
  client = createClient({ url: ":memory:" });
  await client.execute("PRAGMA foreign_keys = ON");
  await client.batch([...MIGRATION, ...buildSeedStatements()], "write");
  db = drizzle(client, { schema }) as unknown as Db;
});

const MASCARA = "Aqua (Water), Cera Alba (Beeswax), Parfum (Fragrance), Linalool, Iron Oxides (CI 77491, CI 77499), Snail Mucin";

describe("brand", () => {
  it("lists the seeded brands", async () => {
    const brands = await caller().brand.list();
    expect(brands.length).toBe(18);
    expect(brands.find((b) => b.slug === "la-roche-posay")?.productCount).toBe(0);
  });

  it("deduplicates brands by slug", async () => {
    const first = await caller().brand.create({ name: "la roche posay", category: "skincare" });
    expect(first.existed).toBe(true);
    expect(first.brand.name).toBe("La Roche-Posay");
    const created = await caller().brand.create({ name: "Glossier", category: "both" });
    expect(created).toMatchObject({ existed: false, brand: { slug: "glossier" } });
  });

  it("requires a device id for writes", async () => {
    await expect(caller(null).brand.create({ name: "Nope", category: "both" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("product", () => {
  it("creates a product with an inline brand and links ingredients in INCI order", async () => {
    const result = await caller().product.create({
      brand: { name: "Lumen Lab", category: "makeup" },
      name: "Night Lash Mascara",
      productType: "mascara",
      rawIngredientsText: MASCARA,
      sourceType: "manual",
    });
    expect(result.status).toBe("created");
    const product = await caller().product.byId({ id: result.productId });
    expect(product.brandName).toBe("Lumen Lab");
    expect(product.isOwner).toBe(true);
    expect(product.ingredients.map((i) => i.id)).toEqual([
      "water",
      "beeswax",
      "fragrance",
      "linalool",
      "iron-oxides",
      "inci_snail-mucin",
    ]);
    expect(product.ingredients.at(-1)).toMatchObject({ riskSeverity: null, displayName: "Snail Mucin" });
  });

  it("detects duplicates by barcode and by brand plus name", async () => {
    const base = { brand: { name: "CeraVe" }, productType: "eye_cream" as const, rawIngredientsText: "Water, Glycerin" };
    const a = await caller().product.create({ ...base, name: "Eye Repair Cream", barcode: "3337875597180" });
    const byName = await caller().product.create({ ...base, name: "eye repair cream" });
    const byBarcode = await caller().product.create({ ...base, name: "Different name", barcode: "3337875597180" });
    expect(byName).toEqual({ status: "duplicate", productId: a.productId });
    expect(byBarcode).toEqual({ status: "duplicate", productId: a.productId });
  });

  it("rejects invalid input with field errors", async () => {
    await expect(
      caller().product.create({ brand: { name: "CeraVe" }, name: "", rawIngredientsText: "Water", barcode: "12" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("bulk imports rows and reports per-row status", async () => {
    const { results } = await caller().product.bulkCreate({
      rows: [
        { brand: "Kosas", name: "Revealer Concealer", productType: "concealer", ingredients: "Water, Squalane, Mica" },
        { brand: "kosas", name: "Revealer Concealer", ingredients: "Water" },
        { brand: "Brand New Co", name: "Brow Gel", productType: "other", ingredients: "Water, Glycerin, Panthenol" },
      ],
    });
    expect(results.map((r) => r.status)).toEqual(["created", "duplicate", "created"]);
    const list = await caller().product.list({ search: "kosas" });
    expect(list).toHaveLength(1);
    expect(list[0]?.productType).toBe("concealer");
  });

  it("only lets the creator delete a product", async () => {
    const { productId } = await caller().product.create({ brand: { name: "Essence" }, name: "Liner", rawIngredientsText: "Water" });
    await expect(caller(BOB).product.remove({ id: productId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(ALICE).product.remove({ id: productId })).resolves.toEqual({ ok: true });
  });
});

describe("profile", () => {
  it("stores presets and triggers per device and deduplicates triggers", async () => {
    await caller().profile.setPresets({ presets: ["contact-lens", "fragrance-sensitive"] });
    await caller().profile.addTrigger({ target: { kind: "ingredient", ingredientId: "linalool" }, severity: "severe" });
    await caller().profile.addTrigger({ target: { kind: "family", family: "lanolin" } });
    await caller().profile.addTrigger({ target: { kind: "term", term: "Snail Mucin" } });
    const dupe = await caller().profile.addTrigger({ target: { kind: "term", term: "snail mucin" } });
    expect(dupe.duplicate).toBe(true);

    const alice = await caller().profile.get();
    expect(alice.presets).toEqual(["contact-lens", "fragrance-sensitive"]);
    expect(alice.triggers.map((t) => t.label).sort()).toEqual(["Linalool", "Snail Mucin", "lanolin"]);

    const bob = await caller(BOB).profile.get();
    expect(bob).toEqual({ presets: [], triggers: [] });
  });

  it("rejects unknown ingredient ids", async () => {
    await expect(
      caller().profile.addTrigger({ target: { kind: "ingredient", ingredientId: "does-not-exist" } }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("shelf", () => {
  it("tracks statuses and surfaces ingredients shared by reactive products but not safe ones", async () => {
    const add = (name: string, ingredients: string) =>
      caller().product.create({ brand: { name: "Essence" }, name, rawIngredientsText: ingredients });
    const a = await add("Mascara A", "Water, Shellac, Linalool, Glycerin");
    const b = await add("Mascara B", "Water, Shellac, Dimethicone");
    const safe = await add("Mascara C", "Water, Glycerin, Dimethicone");

    await caller().shelf.upsert({ productId: a.productId, status: "reaction", reactionSymptoms: ["eyelid_swelling"] });
    await caller().shelf.upsert({ productId: b.productId, status: "reaction", reactionSymptoms: ["itching", "watery_eyes"] });
    await caller().shelf.upsert({ productId: safe.productId, status: "safe", reactionSymptoms: ["stinging"] });

    const list = await caller().shelf.list();
    expect(list).toHaveLength(3);
    expect(list.find((r) => r.id === safe.productId)?.reactionSymptoms).toEqual([]);

    const insights = await caller().shelf.insights();
    expect(insights.reactionProducts).toBe(2);
    expect(insights.suspects[0]).toMatchObject({ ingredientId: "shellac", reactionCount: 2 });
    expect(insights.suspects.map((s) => s.ingredientId)).not.toContain("water");
    expect(insights.suspects.map((s) => s.ingredientId)).not.toContain("dimethicone");

    await caller().shelf.upsert({ productId: a.productId, status: "testing" });
    expect((await caller().shelf.forProduct({ productId: a.productId }))?.status).toBe("testing");
    expect(await caller(BOB).shelf.list()).toEqual([]);
  });
});
