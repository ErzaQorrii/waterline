import type { BrandCategory, ProductType, SourceType } from "../../../shared/domain";

export type BrandSelection =
  | { kind: "existing"; id: string; name: string }
  | { kind: "new"; name: string; category: BrandCategory };

export interface ProductDraft {
  brand: BrandSelection | null;
  name: string;
  productType: ProductType;
  barcode: string;
  ingredients: string;
  sourceType: SourceType;
  imageUrl: string | null;
  notice: string | null;
}

export type FieldErrors = Partial<Record<"brand" | "name" | "productType" | "barcode" | "rawIngredientsText", string>>;

export const emptyDraft = (): ProductDraft => ({
  brand: null,
  name: "",
  productType: "other",
  barcode: "",
  ingredients: "",
  sourceType: "manual",
  imageUrl: null,
  notice: null,
});

export function firstErrors(fieldErrors: Record<string, string[] | undefined> | null | undefined): FieldErrors {
  const out: FieldErrors = {};
  if (!fieldErrors) return out;
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const message = messages?.[0];
    if (message && (key === "brand" || key === "name" || key === "productType" || key === "barcode" || key === "rawIngredientsText")) {
      out[key] = message;
    }
  }
  return out;
}
