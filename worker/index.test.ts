import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "./index";
import { suggestContext } from "./openbeautyfacts";

const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;

const call = (path: string, init?: RequestInit) => app.request(path, init, {} as Env, ctx);

const MASCARA = {
  code: "4250947516027",
  product_name: "Lash Princess",
  brands: "Essence,cosnova",
  image_front_small_url: "https://images.example/1.jpg",
  ingredients_text: "Aqua, Cera Alba, Parfum",
  categories_tags: ["en:eyes", "en:mascara"],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  const store = new Map<string, Response>();
  vi.stubGlobal("caches", {
    default: {
      match: async (req: Request) => store.get(req.url)?.clone(),
      put: async (req: Request, res: Response) => void store.set(req.url, res),
    },
  });
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("POST /api/analyze", () => {
  it("analyses an ingredient list", async () => {
    const res = await call("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ingredients: "Water, Methylisothiazolinone", context: "eye", sensitivities: [] }),
    });
    expect(res.status).toBe(200);
    const body = await res.json<{ verdict: string; findings: { key: string; category: string }[] }>();
    expect(body.verdict).toBe("high");
    expect(body.findings[0]).toMatchObject({ key: "methylisothiazolinone", category: "known_allergen" });
  });

  it("falls back to eye context and drops unknown sensitivities", async () => {
    const res = await call("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ ingredients: "Lanolin", context: "elbow", sensitivities: ["lanolin", "<script>"] }),
    });
    const body = await res.json<{ context: string; verdict: string }>();
    expect(body.context).toBe("eye");
    expect(body.verdict).toBe("avoid");
  });

  it("rejects malformed bodies", async () => {
    expect((await call("/api/analyze", { method: "POST", body: "not json" })).status).toBe(400);
    expect((await call("/api/analyze", { method: "POST", body: JSON.stringify({ ingredients: 4 }) })).status).toBe(400);
  });

  it("rejects oversized ingredient lists", async () => {
    const res = await call("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ ingredients: "a, ".repeat(5000), context: "eye" }),
    });
    expect(res.status).toBe(413);
  });
});

describe("GET /api/search", () => {
  it("maps Open Beauty Facts products and lists ones with ingredients first", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ products: [{ ...MASCARA, code: "1", ingredients_text: "" }, MASCARA] }),
    );
    const res = await call("/api/search?q=mascara");
    expect(res.status).toBe(200);
    const { products } = await res.json<{ products: { code: string; brand: string; suggestedContext: string }[] }>();
    expect(products.map((p) => p.code)).toEqual([MASCARA.code, "1"]);
    expect(products[0]?.brand).toBe("Essence");
    expect(products[0]?.suggestedContext).toBe("eye");
  });

  it("sends a descriptive User-Agent upstream", async () => {
    fetchMock.mockResolvedValueOnce(json({ products: [] }));
    await call("/api/search?q=serum");
    const request = fetchMock.mock.calls[0]?.[0] as Request;
    expect(request.headers.get("User-Agent")).toMatch(/^Waterline\//);
    expect(request.url).toContain("search_terms=serum");
  });

  it("looks up barcodes directly", async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 1, product: MASCARA }));
    const res = await call(`/api/search?q=${MASCARA.code}`);
    const { products } = await res.json<{ products: unknown[] }>();
    expect(products).toHaveLength(1);
    expect((fetchMock.mock.calls[0]?.[0] as Request).url).toContain(`/product/${MASCARA.code}.json`);
  });

  it("serves repeat queries from cache", async () => {
    fetchMock.mockResolvedValueOnce(json({ products: [MASCARA] }));
    await call("/api/search?q=lash");
    await call("/api/search?q=lash");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("validates the query length", async () => {
    expect((await call("/api/search?q=a")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 502 when the upstream fails", async () => {
    fetchMock.mockResolvedValueOnce(new Response("down", { status: 503 }));
    const res = await call("/api/search?q=toner");
    expect(res.status).toBe(502);
  });
});

describe("GET /api/product/:code", () => {
  it("returns 404 for unknown products", async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 0 }));
    expect((await call("/api/product/123456789")).status).toBe(404);
  });

  it("ignores non-numeric codes", async () => {
    expect((await call("/api/product/abc")).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GET /api/ingredients", () => {
  it("exposes the knowledge base and presets", async () => {
    const body = await (await call("/api/ingredients")).json<{ ingredients: Record<string, unknown>[]; presets: unknown[] }>();
    expect(body.ingredients.length).toBeGreaterThan(100);
    expect(body.ingredients[0]).not.toHaveProperty("matchMode");
    expect(body.presets).toHaveLength(3);
  });
});

describe("suggestContext", () => {
  it("infers usage area from categories", () => {
    expect(suggestContext(["en:eyeliners"])).toBe("eye");
    expect(suggestContext(["en:shower-gels"])).toBe("rinse-off");
    expect(suggestContext(["en:moisturizers"])).toBe("face");
  });
});
