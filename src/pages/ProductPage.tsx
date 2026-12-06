import { CaretRightIcon, TrashIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { PRODUCT_TYPE_AREA, PRODUCT_TYPE_LABEL, type SourceType } from "../../shared/domain";
import { ShelfControl } from "../components/catalog/ShelfControl";
import { Results, ResultsSkeleton } from "../components/Results";
import { Button, EmptyState, InlineError, PageContainer, Skeleton, errorMessage } from "../components/ui";
import { useAnalysis } from "../lib/profile";
import { useTRPC } from "../lib/trpc";

const SOURCE_LABEL: Record<SourceType, string> = {
  manual: "Added by hand",
  open_beauty_facts: "Imported from Open Beauty Facts",
  bulk_import: "Bulk imported",
};

export function ProductPage() {
  const { id = "" } = useParams();
  const trpc = useTRPC();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery(trpc.product.byId.queryOptions({ id }, { retry: false }));
  const product = query.data;
  const result = useAnalysis(product?.rawIngredientsText, product ? PRODUCT_TYPE_AREA[product.productType] : "eye");
  const [confirming, setConfirming] = useState(false);

  const remove = useMutation(
    trpc.product.remove.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: trpc.product.list.queryKey() });
        await queryClient.invalidateQueries({ queryKey: trpc.brand.pathKey() });
        navigate("/catalog");
      },
    }),
  );

  if (query.isError && query.error.data?.code === "NOT_FOUND") {
    return (
      <PageContainer>
        <EmptyState
          title="We could not find that product."
          body="It may have been removed by the person who added it."
          action={
            <Link to="/catalog" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Back to the catalog
            </Link>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-ink-2">
        <Link to="/catalog" className="hover:text-ink">
          Catalog
        </Link>
        <CaretRightIcon size={12} className="text-ink-3" aria-hidden />
        {product ? (
          <Link to={`/brands/${product.brandSlug}`} className="hover:text-ink">
            {product.brandName}
          </Link>
        ) : (
          <Skeleton className="h-4 w-20 rounded-full" />
        )}
      </nav>

      {query.isError && (
        <div className="mt-6">
          <InlineError message={errorMessage(query.error)} />
        </div>
      )}

      <header className="mt-5">
        {product ? (
          <>
            <h1 className="max-w-[28ch] text-3xl font-semibold tracking-tight text-ink md:text-4xl">{product.name}</h1>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
              <span>{PRODUCT_TYPE_LABEL[product.productType]}</span>
              {product.barcode && <span className="font-mono">{product.barcode}</span>}
              <span>{SOURCE_LABEL[product.sourceType]}</span>
            </p>
          </>
        ) : (
          <div className="grid gap-3">
            <Skeleton className="h-10 w-80 max-w-full rounded-2xl" />
            <Skeleton className="h-4 w-56 rounded-full" />
          </div>
        )}
      </header>

      <div className="mt-10">
        {!result || !product ? (
          <ResultsSkeleton />
        ) : (
          <Results result={result} product={{ name: product.name, brand: product.brandName }} />
        )}
      </div>

      {product && (
        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ShelfControl productId={product.id} />
          </div>
          <div className="grid content-start gap-4 lg:col-span-5">
            <details className="group rounded-2xl border border-line bg-surface p-6">
              <summary className="cursor-pointer text-sm font-semibold text-ink">Ingredient list as entered</summary>
              <p className="mt-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink-2">{product.rawIngredientsText}</p>
            </details>
            {product.isOwner && (
              <div className="rounded-2xl border border-line bg-surface p-6">
                <p className="text-sm font-semibold text-ink">You added this product</p>
                <p className="mt-1 text-sm text-ink-2">Deleting it removes it from the catalog for everyone.</p>
                {remove.isError && (
                  <div className="mt-3">
                    <InlineError message={errorMessage(remove.error)} />
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {confirming ? (
                    <>
                      <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate({ id: product.id })}>
                        <TrashIcon size={16} />
                        {remove.isPending ? "Deleting..." : "Yes, delete it"}
                      </Button>
                      <Button variant="ghost" onClick={() => setConfirming(false)}>
                        Keep it
                      </Button>
                    </>
                  ) : (
                    <Button variant="danger" onClick={() => setConfirming(true)}>
                      <TrashIcon size={16} />
                      Delete product
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
