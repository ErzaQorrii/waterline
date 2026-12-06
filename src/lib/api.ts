import type {
  AnalysisResult,
  AnalyzeRequest,
  ProductSummary,
  PublicRule,
  SensitivityGroup,
} from "../../shared/types";

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiError("You appear to be offline. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !body) {
    throw new ApiError(body?.error ?? `Request failed (${response.status}).`);
  }
  return body;
}

export const searchProducts = (query: string, signal?: AbortSignal) =>
  request<{ products: ProductSummary[] }>(`/api/search?q=${encodeURIComponent(query)}`, { signal }).then(
    (r) => r.products,
  );

export const fetchProduct = (code: string) =>
  request<{ product: ProductSummary }>(`/api/product/${encodeURIComponent(code)}`).then((r) => r.product);

export const analyzeIngredients = (payload: AnalyzeRequest) =>
  request<AnalysisResult>("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const fetchIndex = () =>
  request<{ rules: PublicRule[]; groups: { id: SensitivityGroup; label: string }[] }>("/api/ingredients");
