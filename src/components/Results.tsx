import {
  ArrowCounterClockwiseIcon,
  CaretDownIcon,
  CheckCircleIcon,
  InfoIcon,
  SealWarningIcon,
  UserFocusIcon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useId, useState } from "react";
import type { AnalysisResult, Finding, ProductSummary } from "../../shared/types";
import {
  CATEGORY_LABEL,
  CONCERN_LABEL,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  USAGE_OPTIONS,
  VERDICT_META,
} from "../lib/labels";
import { ProductThumb } from "./Checker";

const EASE = [0.16, 1, 0.3, 1] as const;

export function ResultsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12" aria-label="Analysing ingredients">
      <div className="grid gap-4 rounded-2xl border border-line bg-surface p-6 lg:col-span-5">
        <div className="skeleton h-4 w-32 rounded-full" />
        <div className="skeleton h-16 w-40 rounded-2xl" />
        <div className="skeleton h-4 w-full rounded-full" />
        <div className="skeleton h-4 w-2/3 rounded-full" />
      </div>
      <div className="grid gap-3 lg:col-span-7">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-16 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function Results({
  result,
  product,
  onReset,
}: {
  result: AnalysisResult;
  product: ProductSummary | null;
  onReset: () => void;
}) {
  const meta = VERDICT_META[result.verdict];
  const flaggedCount = result.ingredients.filter((i) => i.ruleIds.length > 0).length;
  const area = USAGE_OPTIONS.find((o) => o.id === result.context)?.label.toLowerCase();

  return (
    <div className="grid gap-10">
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <motion.aside
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-24 lg:col-span-5"
        >
          {product && (
            <div className="mb-6 flex items-center gap-4">
              <ProductThumb url={product.imageUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-ink">{product.name}</p>
                <p className="truncate text-sm text-ink-3">{product.brand || "Unknown brand"}</p>
              </div>
            </div>
          )}

          <p className="text-sm text-ink-2">Eye concern score, used on the {area}</p>
          <div className="mt-1 flex items-end gap-3">
            <span className="font-mono text-7xl font-medium tracking-tighter text-ink tabular-nums">
              {result.score}
            </span>
            <span className="mb-3 font-mono text-sm text-ink-3">/ 100</span>
          </div>

          <span
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${meta.bg} ${meta.text}`}
          >
            {result.verdict === "low" ? <CheckCircleIcon size={16} weight="fill" /> : <SealWarningIcon size={16} weight="fill" />}
            {meta.label}
          </span>

          <p className="mt-4 text-lg leading-snug font-medium text-ink">{result.headline}</p>
          <p className="mt-2 text-sm text-ink-2">
            {flaggedCount} of {result.ingredientCount} ingredients flagged.
          </p>

          {result.notes.length > 0 && (
            <ul className="mt-5 grid gap-2">
              {result.notes.map((note) => (
                <li key={note} className="flex gap-2 text-sm text-ink-2">
                  <InfoIcon size={16} className="mt-0.5 shrink-0 text-accent" />
                  {note}
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={onReset}
            className="press mt-6 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:border-ink-3"
          >
            <ArrowCounterClockwiseIcon size={16} />
            Check another
          </button>
        </motion.aside>

        <div className="lg:col-span-7">
          <h3 className="text-xl font-semibold tracking-tight text-ink">What we found</h3>
          {result.findings.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
              <CheckCircleIcon size={32} className="mx-auto text-low" />
              <p className="mt-3 font-medium text-ink">No known eye irritants or allergens matched.</p>
              <p className="mx-auto mt-1 max-w-[46ch] text-sm text-ink-2">
                Any ingredient can still bother someone. Patch test new eye products behind the ear for 48 hours.
              </p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-3">
              {result.findings.map((finding, i) => (
                <motion.li
                  key={finding.ruleId}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: Math.min(i, 8) * 0.05, ease: EASE }}
                >
                  <FindingCard finding={finding} defaultOpen={i === 0} />
                </motion.li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <IngredientStrip result={result} />
    </div>
  );
}

function FindingCard({ finding, defaultOpen }: { finding: Finding; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const tone = SEVERITY_TONE[finding.severity];

  return (
    <div className={`rounded-2xl border bg-surface ${finding.personal ? "border-high" : "border-line"}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-4 px-5 py-4 text-left"
      >
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone.bg} ${tone.text}`}>
          {SEVERITY_LABEL[finding.severity]}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{finding.name}</span>
          <span className="block truncate text-xs text-ink-3">
            Listed as <span className="font-mono">{finding.matchedAs}</span>
            {finding.mayContain ? ", in the may-contain shades" : `, number ${finding.position + 1} on the list`}
          </span>
        </span>
        {finding.personal && (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-high-soft px-2.5 py-1 text-xs font-semibold text-high sm:inline-flex">
            <UserFocusIcon size={14} weight="bold" />
            On your list
          </span>
        )}
        <CaretDownIcon size={16} className={`shrink-0 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <motion.div
          id={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="grid gap-3 px-5 pb-5 text-sm"
        >
          {finding.personal && (
            <p className="font-medium text-high sm:hidden">This matches a sensitivity you selected.</p>
          )}
          <p className="text-ink-2">{finding.summary}</p>
          <div className="rounded-xl bg-surface-2 px-4 py-3">
            <p className="text-xs font-semibold text-ink">Around the eyes</p>
            <p className="mt-1 text-ink-2">{finding.eyeNote}</p>
          </div>
          <p className="text-xs text-ink-3">
            {CATEGORY_LABEL[finding.category]}, {CONCERN_LABEL[finding.concern].toLowerCase()}
            {finding.regulatory && <span className="block pt-1">{finding.regulatory}</span>}
          </p>
        </motion.div>
      )}
    </div>
  );
}

function IngredientStrip({ result }: { result: AnalysisResult }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-xl font-semibold tracking-tight text-ink">Full ingredient list</h3>
        <ul className="flex flex-wrap gap-3 text-xs text-ink-2" aria-label="Legend">
          <LegendItem className="bg-high-soft text-high" label="High" />
          <LegendItem className="bg-mid-soft text-mid" label="Moderate" />
          <LegendItem className="bg-low-soft text-low" label="Mild" />
          <LegendItem className="border border-line text-ink-2" label="Not flagged" />
        </ul>
      </div>
      <ol className="mt-4 flex flex-wrap gap-1.5">
        {result.ingredients.map((ingredient) => {
          const tone = ingredient.severity ? SEVERITY_TONE[ingredient.severity] : null;
          return (
            <li
              key={`${ingredient.position}-${ingredient.display}`}
              className={`rounded-full px-3 py-1 font-mono text-xs ${
                tone ? `${tone.bg} ${tone.text} font-medium` : "border border-line text-ink-2"
              } ${ingredient.personal ? "ring-2 ring-high ring-offset-1 ring-offset-bg" : ""} ${
                ingredient.mayContain ? "opacity-75" : ""
              }`}
            >
              {ingredient.display}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function LegendItem({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-5 rounded-full ${className}`} aria-hidden />
      {label}
    </li>
  );
}
