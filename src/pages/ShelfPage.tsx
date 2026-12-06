import { BooksIcon, CheckIcon, PlusIcon, UserFocusIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { SHELF_STATUSES, type ShelfStatus } from "../../shared/domain";
import { ProductCard, ProductGridSkeleton } from "../components/catalog/ProductCard";
import { Badge, Button, EmptyState, InlineError, PageContainer, PageHeader, Skeleton, errorMessage } from "../components/ui";
import { CATEGORY_META, SEVERITY_META, STATUS_META, SYMPTOM_LABEL } from "../lib/labels";
import { useInvalidateProfile, useProfile } from "../lib/profile";
import { useTRPC } from "../lib/trpc";

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

export function relativeTime(value: Date | string | number): string {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return RELATIVE.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

type Filter = ShelfStatus | "all";

export function ShelfPage() {
  const trpc = useTRPC();
  const shelf = useQuery(trpc.shelf.list.queryOptions());
  const [filter, setFilter] = useState<Filter>("all");

  const entries = shelf.data ?? [];
  const counts = Object.fromEntries(SHELF_STATUSES.map((s) => [s, entries.filter((e) => e.status === s).length])) as Record<
    ShelfStatus,
    number
  >;
  const visible = filter === "all" ? entries : entries.filter((e) => e.status === filter);

  return (
    <PageContainer>
      <PageHeader
        title="My shelf"
        description="Mark products as safe, reactive, in testing or on your wishlist. Over time Waterline compares them to find what your eyes dislike."
      />

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <section className="lg:col-span-8" aria-label="Shelf products">
          <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Filter by status">
            <FilterTab active={filter === "all"} onClick={() => setFilter("all")} label="All" count={entries.length} />
            {SHELF_STATUSES.map((s) => (
              <FilterTab key={s} active={filter === s} onClick={() => setFilter(s)} label={STATUS_META[s].label} count={counts[s]} />
            ))}
          </div>

          <div className="mt-6">
            {shelf.isPending && <ProductGridSkeleton count={4} />}
            {shelf.isError && <InlineError message={errorMessage(shelf.error)} />}
            {shelf.data && entries.length === 0 && (
              <EmptyState
                icon={<BooksIcon size={22} />}
                title="Your shelf is empty."
                body="Open any product in the catalog and choose how your eyes reacted to it."
                action={
                  <Link
                    to="/catalog"
                    className="press inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90"
                  >
                    Browse the catalog
                  </Link>
                }
              />
            )}
            {shelf.data && entries.length > 0 && visible.length === 0 && (
              <p className="rounded-2xl bg-surface-2 px-6 py-8 text-center text-sm text-ink-2">
                Nothing marked as {STATUS_META[filter as ShelfStatus].label.toLowerCase()} yet.
              </p>
            )}
            {visible.length > 0 && (
              <ul className="grid gap-4 sm:grid-cols-2">
                {visible.map((entry) => (
                  <li key={entry.shelfId}>
                    <ProductCard
                      product={entry}
                      footer={
                        <div className="grid gap-2 border-t border-line pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge tone={STATUS_META[entry.status]}>{STATUS_META[entry.status].label}</Badge>
                            <span className="text-xs text-ink-3">Updated {relativeTime(entry.updatedAt)}</span>
                          </div>
                          {entry.reactionSymptoms.length > 0 && (
                            <p className="text-xs text-ink-2">{entry.reactionSymptoms.map((s) => SYMPTOM_LABEL[s]).join(", ")}</p>
                          )}
                          {entry.notes && <p className="line-clamp-2 text-xs text-ink-3">{entry.notes}</p>}
                        </div>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="lg:col-span-4">
          <SuspectsPanel />
        </aside>
      </div>
    </PageContainer>
  );
}

function FilterTab({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`press inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-sm ${
        active ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:border-ink-3"
      }`}
    >
      {label}
      <span className={`font-mono text-xs ${active ? "opacity-80" : "text-ink-3"}`}>{count}</span>
    </button>
  );
}

function SuspectsPanel() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const insights = useQuery(trpc.shelf.insights.queryOptions());
  const profile = useProfile();
  const invalidateProfile = useInvalidateProfile();
  const addTrigger = useMutation(
    trpc.profile.addTrigger.mutationOptions({
      onSuccess: async () => {
        await invalidateProfile();
        await queryClient.invalidateQueries({ queryKey: trpc.shelf.insights.queryKey() });
      },
    }),
  );
  const triggerIds = new Set((profile.data?.triggers ?? []).map((t) => t.ingredientId).filter(Boolean));

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-24">
      <div className="flex items-center gap-2">
        <UserFocusIcon size={20} className="text-accent" aria-hidden />
        <h2 className="text-lg font-semibold text-ink">Possible triggers</h2>
      </div>
      <p className="mt-2 text-sm text-ink-2">
        Ingredients found in products you reacted to, but in none of the products you marked safe.
      </p>

      {insights.isPending && (
        <div className="mt-5 grid gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      )}
      {insights.isError && (
        <div className="mt-5">
          <InlineError message={errorMessage(insights.error)} />
        </div>
      )}
      {insights.data && insights.data.reactionProducts === 0 && (
        <p className="mt-5 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
          Mark at least one product as a reaction to see suspects. Marking products as safe narrows the list.
        </p>
      )}
      {insights.data && insights.data.reactionProducts > 0 && (
        <>
          <p className="mt-4 font-mono text-xs text-ink-3">
            {insights.data.reactionProducts} reaction, {insights.data.safeProducts} safe
          </p>
          {insights.data.suspects.length === 0 ? (
            <p className="mt-3 text-sm text-ink-2">
              Every ingredient in your reactive products also appears in a safe one, so nothing stands out yet.
            </p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {insights.data.suspects.map((s) => {
                const already = triggerIds.has(s.ingredientId);
                const pending = addTrigger.isPending && addTrigger.variables?.target.kind === "ingredient" && addTrigger.variables.target.ingredientId === s.ingredientId;
                return (
                  <li key={s.ingredientId} className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{s.displayName}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-3">
                        <span>
                          In {s.reactionCount} of {insights.data.reactionProducts} reactions
                        </span>
                        {s.ocularRiskCategory && <span>{CATEGORY_META[s.ocularRiskCategory].label}</span>}
                      </p>
                    </div>
                    {s.riskSeverity && s.riskSeverity !== "safe" && (
                      <Badge tone={SEVERITY_META[s.riskSeverity]}>{SEVERITY_META[s.riskSeverity].label}</Badge>
                    )}
                    {already ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-low">
                        <CheckIcon size={12} weight="bold" />
                        Added
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        aria-label={`Add ${s.displayName} as a trigger`}
                        onClick={() => addTrigger.mutate({ target: { kind: "ingredient", ingredientId: s.ingredientId } })}
                      >
                        <PlusIcon size={12} weight="bold" />
                        Trigger
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {addTrigger.isError && (
            <div className="mt-3">
              <InlineError message={errorMessage(addTrigger.error)} />
            </div>
          )}
          <p className="mt-4 text-xs text-ink-3">A pattern is a hint, not a diagnosis. A dermatologist can confirm it with a patch test.</p>
        </>
      )}
    </div>
  );
}
