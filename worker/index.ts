import { Hono } from "hono";
import { analyze } from "../shared/analyze";
import { RULES, SENSITIVITY_GROUPS, toPublicRule } from "../shared/ingredients";
import type { AnalyzeRequest, SensitivityGroup, UsageArea } from "../shared/types";
import { UpstreamError, getProduct, searchProducts } from "./openbeautyfacts";

const USAGE_AREAS: UsageArea[] = ["eye", "face", "rinse-off"];
const GROUP_IDS = new Set<string>(SENSITIVITY_GROUPS.map((g) => g.id));
const MAX_INGREDIENT_CHARS = 8_000;

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.onError((err, c) => {
  if (err instanceof UpstreamError) {
    return c.json({ error: "The product database is not responding right now. Try again, or paste the ingredients." }, 502);
  }
  if (err.name === "TimeoutError") {
    return c.json({ error: "The product database took too long to answer. Try again in a moment." }, 504);
  }
  console.error(err);
  return c.json({ error: "Something went wrong on our side." }, 500);
});

app.get("/health", (c) => c.json({ ok: true }));

app.get("/search", async (c) => {
  const query = (c.req.query("q") ?? "").trim();
  if (query.length < 2 || query.length > 100) {
    return c.json({ error: "Search needs between 2 and 100 characters." }, 400);
  }
  if (/^\d{8,14}$/.test(query)) {
    const product = await getProduct(query, c.executionCtx);
    return c.json({ products: product ? [product] : [] });
  }
  const products = await searchProducts(query, c.executionCtx);
  c.header("Cache-Control", "public, max-age=300");
  return c.json({ products });
});

app.get("/product/:code{[0-9]{4,20}}", async (c) => {
  const product = await getProduct(c.req.param("code"), c.executionCtx);
  if (!product) return c.json({ error: "Product not found." }, 404);
  return c.json({ product });
});

app.post("/analyze", async (c) => {
  const body = await c.req.json<Partial<AnalyzeRequest>>().catch(() => null);
  if (!body || typeof body.ingredients !== "string") {
    return c.json({ error: "Send an ingredients string." }, 400);
  }
  if (body.ingredients.length > MAX_INGREDIENT_CHARS) {
    return c.json({ error: "That ingredient list is too long." }, 413);
  }
  const context = USAGE_AREAS.includes(body.context as UsageArea) ? (body.context as UsageArea) : "eye";
  const sensitivities = (Array.isArray(body.sensitivities) ? body.sensitivities : []).filter(
    (s): s is SensitivityGroup => typeof s === "string" && GROUP_IDS.has(s),
  );
  return c.json(analyze({ ingredients: body.ingredients, context, sensitivities }));
});

app.get("/ingredients", (c) => {
  c.header("Cache-Control", "public, max-age=3600");
  return c.json({ rules: RULES.map(toPublicRule), groups: SENSITIVITY_GROUPS });
});

app.notFound((c) => c.json({ error: "Not found." }, 404));

export default app;
