import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { CATALOG } from "../../shared/catalog";
import { SEVERITY_RANK } from "../../shared/match";
import { OCULAR_CATEGORIES, type OcularRiskCategory } from "../../shared/types";
import { CATEGORY_META, FAMILY_LABEL, SEVERITY_META } from "../lib/labels";
import { Badge } from "./ui";

type Filter = "all" | OcularRiskCategory | "safe";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All flagged" },
  ...OCULAR_CATEGORIES.map((c) => ({ id: c, label: CATEGORY_META[c].label })),
  { id: "safe", label: "No concern" },
];

const INITIAL_VISIBLE = 12;

export function IngredientIndex() {
  const searchId = useId();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return CATALOG.filter((i) => {
      if (filter === "safe") return i.riskSeverity === "safe";
      if (i.riskSeverity === "safe" && !q) return false;
      return filter === "all" || i.ocularRiskCategory === filter;
    })
      .filter(
        (i) =>
          !q ||
          i.displayName.toLowerCase().includes(q) ||
          i.inciName.includes(q) ||
          i.aliases.some((a) => a.includes(q)),
      )
      .sort((a, b) => SEVERITY_RANK[b.riskSeverity] - SEVERITY_RANK[a.riskSeverity] || a.displayName.localeCompare(b.displayName));
  }, [filter, deferredQuery]);

  const shown = expanded || deferredQuery ? visible : visible.slice(0, INITIAL_VISIBLE);
  const activeMeta = filter !== "all" && filter !== "safe" ? CATEGORY_META[filter] : null;

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setExpanded(false);
              }}
              className={`press shrink-0 rounded-full border px-4 py-1.5 text-sm ${
                filter === f.id ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:border-ink-3"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="grid gap-1.5 lg:w-72">
          <label htmlFor={searchId} className="text-sm font-medium text-ink">
            Look up an ingredient
          </label>
          <div className="relative">
            <MagnifyingGlassIcon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
            <input
              id={searchId}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. vitamin e"
              className="w-full rounded-xl border border-line bg-surface py-2.5 pr-3 pl-10 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {activeMeta && <p className="mt-5 max-w-[60ch] text-sm text-ink-2">{activeMeta.short}</p>}

      <div className="mt-8">
        {visible.length === 0 ? (
          <p className="rounded-2xl bg-surface-2 px-6 py-8 text-center text-sm text-ink-2">
            “{deferredQuery}” is not in the index. That usually means it has no well documented link to eye irritation.
          </p>
        ) : (
          <ul className="columns-1 gap-4 md:columns-2 xl:columns-3">
            {shown.map((item, i) => {
              const category = item.ocularRiskCategory ? CATEGORY_META[item.ocularRiskCategory] : null;
              const CategoryIcon = category?.icon;
              return (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: (i % 6) * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  className="mb-4 break-inside-avoid rounded-2xl border border-line bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Badge tone={SEVERITY_META[item.riskSeverity]}>{SEVERITY_META[item.riskSeverity].label}</Badge>
                    {category && CategoryIcon && (
                      <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                        <CategoryIcon size={14} aria-hidden />
                        {category.label}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-semibold text-ink">{item.displayName}</h3>
                  <p className="mt-0.5 font-mono text-xs text-ink-3">{item.inciName.toUpperCase()}</p>
                  <p className="mt-2 text-sm text-ink-2">{item.summary}</p>
                  {item.riskSeverity !== "safe" && <p className="mt-3 text-sm text-ink">{item.description}</p>}
                  {(item.aliases.length > 0 || item.families.length > 0) && (
                    <p className="mt-3 text-xs text-ink-3">
                      {item.aliases.length > 0 && <>Also listed as {item.aliases.slice(0, 4).join(", ")}. </>}
                      {item.families.map((f) => FAMILY_LABEL[f]).join(", ")}
                    </p>
                  )}
                </motion.li>
              );
            })}
          </ul>
        )}
        {!deferredQuery && visible.length > INITIAL_VISIBLE && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="press mt-2 rounded-full border border-line px-5 py-2 text-sm font-medium text-ink hover:border-ink-3"
          >
            {expanded ? "Show fewer" : `Show all ${visible.length}`}
          </button>
        )}
      </div>
    </div>
  );
}
