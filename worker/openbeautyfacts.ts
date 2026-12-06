import type { ProductSummary, UsageArea } from "../shared/types";

export interface BackgroundContext {
  waitUntil(promise: Promise<unknown>): void;
}

const BASE = "https://world.openbeautyfacts.org";
const FIELDS = [
  "code",
  "product_name",
  "product_name_en",
  "brands",
  "image_front_small_url",
  "ingredients_text",
  "ingredients_text_en",
  "categories_tags",
].join(",");
const USER_AGENT = "Waterline/0.1 (eye-safety ingredient checker; open-source student project)";
const CACHE_SECONDS = 60 * 60 * 6;

interface RawProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  image_front_small_url?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  categories_tags?: string[];
}

const EYE_TAGS = /eye|mascara|lash|brow|liner|kohl/;
const RINSE_TAGS = /shower|shampoo|soap|body-wash|face-wash|cleansing-gel|conditioner/;

export function suggestContext(tags: string[]): UsageArea {
  if (tags.some((t) => EYE_TAGS.test(t))) return "eye";
  if (tags.some((t) => RINSE_TAGS.test(t))) return "rinse-off";
  return "face";
}

function toSummary(raw: RawProduct): ProductSummary | null {
  if (!raw.code) return null;
  const tags = raw.categories_tags ?? [];
  return {
    code: raw.code,
    name: (raw.product_name || raw.product_name_en || "Unnamed product").trim(),
    brand: (raw.brands ?? "").split(",")[0]?.trim() ?? "",
    imageUrl: raw.image_front_small_url ?? null,
    ingredientsText: (raw.ingredients_text || raw.ingredients_text_en || "").trim(),
    suggestedContext: suggestContext(tags),
    categories: tags.filter((t) => t.startsWith("en:")).map((t) => t.slice(3).replace(/-/g, " ")),
  };
}

async function cachedJson<T>(url: string, ctx: BackgroundContext): Promise<T> {
  const cache = (caches as unknown as { default: Cache }).default;
  const request = new Request(url, { headers: { "User-Agent": USER_AGENT } });
  const hit = await cache.match(request);
  if (hit) return (await hit.json()) as T;

  const response = await fetch(request, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new UpstreamError(response.status);

  const body = await response.text();
  ctx.waitUntil(
    cache.put(
      request,
      new Response(body, {
        headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CACHE_SECONDS}` },
      }),
    ),
  );
  return JSON.parse(body) as T;
}

export class UpstreamError extends Error {
  constructor(readonly status: number) {
    super(`Open Beauty Facts responded with ${status}`);
  }
}

export async function searchProducts(query: string, ctx: BackgroundContext): Promise<ProductSummary[]> {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "24",
    fields: FIELDS,
  });
  const data = await cachedJson<{ products?: RawProduct[] }>(`${BASE}/cgi/search.pl?${params}`, ctx);
  return (data.products ?? [])
    .map(toSummary)
    .filter((p): p is ProductSummary => p !== null)
    .sort((a, b) => Number(Boolean(b.ingredientsText)) - Number(Boolean(a.ingredientsText)));
}

export async function getProduct(code: string, ctx: BackgroundContext): Promise<ProductSummary | null> {
  const data = await cachedJson<{ status?: number; product?: RawProduct }>(
    `${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`,
    ctx,
  );
  if (data.status !== 1 || !data.product) return null;
  return toSummary({ ...data.product, code });
}
