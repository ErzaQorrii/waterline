import { MagnifyingGlassIcon, PackageIcon, PlusIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useId, useState } from "react";
import { Link } from "react-router";
import { PRODUCT_TYPES, PRODUCT_TYPE_LABEL, type ProductType } from "../../shared/domain";
import { ProductCard, ProductGridSkeleton } from "../components/catalog/ProductCard";
import { useImport } from "../components/import/ImportContext";
import { Button, EmptyState, InlineError, PageContainer, PageHeader, Skeleton, errorMessage } from "../components/ui";
import { useTRPC } from "../lib/trpc";

export function CatalogPage() {
  const trpc = useTRPC();
  const { openImport } = useImport();
  const searchId = useId();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ProductType | null>(null);
  const deferredSearch = useDeferredValue(search.trim());

  const products = useQuery(
    trpc.product.list.queryOptions({ search: deferredSearch || undefined, productType: type ?? undefined, limit: 60 }),
  );
  const brands = useQuery(trpc.brand.list.queryOptions());
  const filtering = Boolean(deferredSearch || type);

  return (
    <PageContainer>
      <PageHeader
        title="Catalog"
        description="Every product the community has added, checked for eye-area risks against your triggers and presets."
        actions={
          <>
            <Button variant="secondary" onClick={() => openImport({ tab: "bulk" })}>
              <UploadSimpleIcon size={16} />
              Bulk import
            </Button>
            <Button variant="primary" onClick={() => openImport()}>
              <PlusIcon size={16} weight="bold" />
              Add product
            </Button>
          </>
        }
      />

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,20rem)_1fr] lg:items-end">
        <div className="grid gap-1.5">
          <label htmlFor={searchId} className="text-sm font-medium text-ink">
            Search products
          </label>
          <div className="relative">
            <MagnifyingGlassIcon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, brand or barcode"
              className="w-full rounded-xl border border-line bg-surface py-2.5 pr-3 pl-10 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
            />
          </div>
        </div>
        <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Product type">
          <TypeChip active={type === null} onClick={() => setType(null)}>
            All types
          </TypeChip>
          {PRODUCT_TYPES.map((t) => (
            <TypeChip key={t} active={type === t} onClick={() => setType(type === t ? null : t)}>
              {PRODUCT_TYPE_LABEL[t]}
            </TypeChip>
          ))}
        </div>
      </div>

      <section className="mt-8" aria-labelledby="products-heading">
        <h2 id="products-heading" className="sr-only">
          Products
        </h2>
        {products.isPending && <ProductGridSkeleton />}
        {products.isError && <InlineError message={errorMessage(products.error)} />}
        {products.data && products.data.length === 0 && (
          <EmptyState
            icon={<PackageIcon size={22} />}
            title={filtering ? "No products match those filters." : "The catalog is empty so far."}
            body={
              filtering
                ? "Try another search, or add the product yourself. It takes under a minute."
                : "Add the products you use. Paste an ingredient list, search Open Beauty Facts, or bulk import a spreadsheet."
            }
            action={
              <Button variant="primary" onClick={() => openImport({ searchQuery: deferredSearch || undefined })}>
                <PlusIcon size={16} weight="bold" />
                Add product
              </Button>
            }
          />
        )}
        {products.data && products.data.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.data.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-20 border-t border-line pt-12" aria-labelledby="brands-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="brands-heading" className="text-2xl font-semibold tracking-tight text-ink">
            Brands
          </h2>
          {brands.data && <p className="text-sm text-ink-3">{brands.data.length} brands</p>}
        </div>
        {brands.isPending && (
          <div className="mt-6 flex flex-wrap gap-2">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-32 rounded-full" />
            ))}
          </div>
        )}
        {brands.isError && (
          <div className="mt-6">
            <InlineError message={errorMessage(brands.error)} />
          </div>
        )}
        {brands.data && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {brands.data.map((b) => (
              <li key={b.id}>
                <Link
                  to={`/brands/${b.slug}`}
                  className="press inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink hover:border-ink-3"
                >
                  {b.name}
                  <span className="font-mono text-xs text-ink-3">{b.productCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageContainer>
  );
}

function TypeChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`press shrink-0 rounded-full border px-4 py-1.5 text-sm ${
        active ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:border-ink-3"
      }`}
    >
      {children}
    </button>
  );
}
