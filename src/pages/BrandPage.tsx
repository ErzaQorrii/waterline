import { ArrowLeftIcon, ArrowSquareOutIcon, PackageIcon, PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import type { BrandCategory } from "../../shared/domain";
import { ProductCard, ProductGridSkeleton } from "../components/catalog/ProductCard";
import { useImport } from "../components/import/ImportContext";
import { Button, EmptyState, InlineError, PageContainer, Skeleton, errorMessage } from "../components/ui";
import { useTRPC } from "../lib/trpc";

const CATEGORY_LABEL: Record<BrandCategory, string> = {
  skincare: "Skincare",
  makeup: "Makeup",
  both: "Skincare and makeup",
};

export function BrandPage() {
  const { slug = "" } = useParams();
  const trpc = useTRPC();
  const { openImport } = useImport();
  const query = useQuery(trpc.brand.bySlug.queryOptions({ slug }, { retry: false }));

  if (query.isError && query.error.data?.code === "NOT_FOUND") {
    return (
      <PageContainer>
        <EmptyState
          title="We could not find that brand."
          body="It may have been renamed. Browse the catalog to find it."
          action={
            <Link to="/catalog" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Back to the catalog
            </Link>
          }
        />
      </PageContainer>
    );
  }

  const brand = query.data?.brand;
  const products = query.data?.products ?? [];

  return (
    <PageContainer>
      <Link to="/catalog" className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
        <ArrowLeftIcon size={14} />
        Catalog
      </Link>

      {query.isError && (
        <div className="mt-6">
          <InlineError message={errorMessage(query.error)} />
        </div>
      )}

      <div className="mt-6 flex flex-col gap-6 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
        {brand ? (
          <div>
            <h1 className="text-4xl font-semibold tracking-tighter text-ink md:text-5xl">{brand.name}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
              <span>{CATEGORY_LABEL[brand.category]}</span>
              <span>
                {products.length} {products.length === 1 ? "product" : "products"}
              </span>
              {brand.websiteUrl && (
                <a
                  href={brand.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline"
                >
                  {new URL(brand.websiteUrl).hostname.replace(/^www\./, "")}
                  <ArrowSquareOutIcon size={14} />
                </a>
              )}
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            <Skeleton className="h-12 w-64 rounded-2xl" />
            <Skeleton className="h-4 w-48 rounded-full" />
          </div>
        )}
        {brand && (
          <Button variant="primary" onClick={() => openImport({ brandName: brand.name })}>
            <PlusIcon size={16} weight="bold" />
            Add a {brand.name} product
          </Button>
        )}
      </div>

      <section className="mt-10" aria-label="Products">
        {query.isPending && <ProductGridSkeleton count={3} />}
        {brand && products.length === 0 && (
          <EmptyState
            icon={<PackageIcon size={22} />}
            title={`No ${brand.name} products yet.`}
            body="Search Open Beauty Facts or paste an ingredient list to add the first one."
            action={
              <Button variant="primary" onClick={() => openImport({ tab: "search", searchQuery: brand.name, brandName: brand.name })}>
                Search {brand.name}
              </Button>
            }
          />
        )}
        {products.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageContainer>
  );
}
