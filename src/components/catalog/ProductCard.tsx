import type { ReactNode } from "react";
import { Link } from "react-router";
import { PRODUCT_TYPE_AREA, PRODUCT_TYPE_LABEL, type ProductType } from "../../../shared/domain";
import type { Verdict } from "../../../shared/types";
import { VERDICT_META } from "../../lib/labels";
import { useAnalysis } from "../../lib/profile";
import { Badge } from "../ui";

export interface ProductCardData {
  id: string;
  name: string;
  brandName: string;
  productType: ProductType;
  rawIngredientsText: string;
}

export function useVerdict(product: Pick<ProductCardData, "rawIngredientsText" | "productType">) {
  return useAnalysis(product.rawIngredientsText, PRODUCT_TYPE_AREA[product.productType]);
}

export function VerdictPill({ verdict, score }: { verdict: Verdict; score?: number }) {
  const meta = VERDICT_META[verdict];
  return (
    <Badge tone={meta}>
      {meta.label}
      {score !== undefined && <span className="font-mono font-medium opacity-80">{score}</span>}
    </Badge>
  );
}

export function ProductCard({ product, footer }: { product: ProductCardData; footer?: ReactNode }) {
  const result = useVerdict(product);
  return (
    <div className="group relative flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-ink-3">
      <div className="flex items-start justify-between gap-3">
        <p className="truncate text-xs font-medium text-ink-3">{product.brandName}</p>
        {result && <VerdictPill verdict={result.verdict} score={result.score} />}
      </div>
      <h3 className="mt-2 font-semibold text-ink">
        <Link to={`/products/${product.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus:outline-none">
          {product.name}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-ink-2">
        {PRODUCT_TYPE_LABEL[product.productType]}
        {result && `, ${result.ingredientCount} ingredients`}
      </p>
      {result && result.findings.length > 0 && (
        <p className="mt-3 line-clamp-2 text-xs text-ink-3">
          Flags: {result.findings.slice(0, 4).map((f) => f.name).join(", ")}
          {result.findings.length > 4 && ` and ${result.findings.length - 4} more`}
        </p>
      )}
      {footer && <div className="relative mt-auto pt-4">{footer}</div>}
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton h-36 rounded-2xl" aria-hidden />
      ))}
    </div>
  );
}
