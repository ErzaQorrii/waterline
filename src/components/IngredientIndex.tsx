import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useId, useMemo, useState } from "react";
import type { Category, PublicRule } from "../../shared/types";
import { fetchIndex } from "../lib/api";
import { CATEGORY_LABEL, CONCERN_LABEL, SEVERITY_LABEL, SEVERITY_TONE } from "../lib/labels";
import { InlineError } from "./Checker";

const FILTERS: { id: string; label: string; categories: Category[] | null }[] = [
  { id: "all", label: "All", categories: null },
  { id: "preservative", label: "Preservatives", categories: ["preservative"] },
  { id: "fragrance", label: "Fragrance", categories: ["fragrance"] },
  { id: "botanical", label: "Plant extracts", categories: ["botanical"] },
  { id: "active", label: "Actives and UV filters", categories: ["active", "uv-filter"] },
  { id: "lash", label: "Lash and brow", categories: ["adhesive", "lash-growth", "dye"] },
  { id: "color", label: "Pigments and particles", categories: ["colorant", "particle"] },
  { id: "base", label: "Base ingredients", categories: ["surfactant", "solvent", "emollient"] },
];

const INITIAL_VISIBLE = 12;

export function IngredientIndex() {
  const searchId = useId();
  const [rules, setRules] = useState<PublicRule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchIndex()
      .then((data) => !cancelled && setRules(data.rules))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    if (!rules) return [];
    const categories = FILTERS.find((f) => f.id === filter)?.categories;
    const q = query.trim().toLowerCase();
    return rules
      .filter((r) => !categories || categories.includes(r.category))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q))
      .sort((a, b) => b.severity - a.severity || a.name.localeCompare(b.name));
  }, [rules, filter, query]);

  const shown = expanded || query ? visible : visible.slice(0, INITIAL_VISIBLE);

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
              placeholder="e.g. limonene"
              className="w-full rounded-xl border border-line bg-surface py-2.5 pr-3 pl-10 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="mt-8">
        {error && <InlineError message={error} />}
        {!rules && !error && (
          <div className="columns-1 gap-4 md:columns-2 xl:columns-3">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton mb-4 break-inside-avoid rounded-2xl" style={{ height: 120 + (i % 3) * 36 }} />
            ))}
          </div>
        )}
        {rules && visible.length === 0 && (
          <p className="rounded-2xl bg-surface-2 px-6 py-8 text-center text-sm text-ink-2">
            “{query}” is not in the index. That usually means it has no well documented link to eye irritation.
          </p>
        )}
        {rules && visible.length > 0 && (
          <ul className="columns-1 gap-4 md:columns-2 xl:columns-3">
            {shown.map((rule, i) => {
              const tone = SEVERITY_TONE[rule.severity];
              return (
                <motion.li
                  key={rule.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: (i % 6) * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  className="mb-4 break-inside-avoid rounded-2xl border border-line bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.bg} ${tone.text}`}>
                      {SEVERITY_LABEL[rule.severity]}
                    </span>
                    <span className="text-xs text-ink-3">{CATEGORY_LABEL[rule.category]}</span>
                  </div>
                  <h3 className="mt-3 font-semibold text-ink">{rule.name}</h3>
                  <p className="mt-1 text-sm text-ink-2">{rule.summary}</p>
                  <p className="mt-3 text-sm text-ink">{rule.eyeNote}</p>
                  <p className="mt-3 text-xs text-ink-3">{CONCERN_LABEL[rule.concern]}</p>
                </motion.li>
              );
            })}
          </ul>
        )}
        {rules && !query && visible.length > INITIAL_VISIBLE && (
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
