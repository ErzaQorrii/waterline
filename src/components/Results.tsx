import {
  ArrowCounterClockwiseIcon,
  CaretDownIcon,
  CheckCircleIcon,
  InfoIcon,
  SealWarningIcon,
  SparkleIcon,
  UserFocusIcon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { PRESETS_BY_ID } from "../../shared/presets";
import { OCULAR_CATEGORIES, type AnalysisResult, type Finding } from "../../shared/types";
import { CATEGORY_META, FAMILY_LABEL, SEVERITY_META, USAGE_OPTIONS, VERDICT_META } from "../lib/labels";
import { ProductThumb } from "./ProductThumb";
import { Badge, Skeleton } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;

export interface ResultsProduct {
  name: string;
  brand: string;
  imageUrl?: string | null;
}

export function ResultsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12" aria-label="Analysing ingredients">
      <div className="grid gap-4 rounded-2xl border border-line bg-surface p-6 lg:col-span-5">
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-16 w-40 rounded-2xl" />
        <Skeleton className="h-4 w-full rounded-full" />
        <Skeleton className="h-4 w-2/3 rounded-full" />
      </div>
      <div className="grid gap-3 lg:col-span-7">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function Results({
  result,
  product,
  onReset,
  actions,
}: {
  result: AnalysisResult;
  product?: ResultsProduct | null;
  onReset?: () => void;
  actions?: ReactNode;
}) {
  const meta = VERDICT_META[result.verdict];
  const flaggedCount = result.ingredients.filter((i) => i.riskSeverity && i.riskSeverity !== "safe").length;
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
              <ProductThumb url={product.imageUrl ?? null} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-ink">{product.name}</p>
                <p className="truncate text-sm text-ink-3">{product.brand || "Unknown brand"}</p>
              </div>
            </div>
          )}

          <p className="text-sm text-ink-2">Eye concern score, used on the {area}</p>
          <div className="mt-1 flex items-end gap-3">
            <span className="font-mono text-7xl font-medium tracking-tighter text-ink tabular-nums">{result.score}</span>
            <span className="mb-3 font-mono text-sm text-ink-3">/ 100</span>
          </div>

          <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${meta.bg} ${meta.text}`}>
            {result.verdict === "low" ? <CheckCircleIcon size={16} weight="fill" /> : <SealWarningIcon size={16} weight="fill" />}
            {meta.label}
          </span>

          <p className="mt-4 text-lg leading-snug font-medium text-ink">{result.headline}</p>
          <p className="mt-2 text-sm text-ink-2">
            {flaggedCount} of {result.ingredientCount} ingredients flagged.
          </p>

          <CategoryBreakdown counts={result.categoryCounts} />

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

          {(onReset || actions) && (
            <div className="mt-6 flex flex-wrap gap-2">
              {actions}
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="press inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:border-ink-3"
                >
                  <ArrowCounterClockwiseIcon size={16} />
                  Check another
                </button>
              )}
            </div>
          )}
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
                  key={finding.key}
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

function CategoryBreakdown({ counts }: { counts: AnalysisResult["categoryCounts"] }) {
  const active = OCULAR_CATEGORIES.filter((c) => counts[c] > 0);
  if (active.length === 0) return null;
  return (
    <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Eye-area concerns found">
      {active.map((c) => {
        const { label, icon: Icon } = CATEGORY_META[c];
        return (
          <li key={c} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink-2">
            <Icon size={14} className="text-accent" aria-hidden />
            {label}
            <span className="font-mono text-ink">{counts[c]}</span>
          </li>
        );
      })}
    </ul>
  );
}

function FindingCard({ finding, defaultOpen }: { finding: Finding; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const category = finding.category ? CATEGORY_META[finding.category] : null;

  return (
    <div className={`rounded-2xl border bg-surface ${finding.personal ? "border-high" : "border-line"}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-4 px-5 py-4 text-left"
      >
        <Badge tone={SEVERITY_META[finding.severity]}>{SEVERITY_META[finding.severity].label}</Badge>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{finding.name}</span>
          <span className="block truncate text-xs text-ink-3">
            {category ? `${category.label}. ` : ""}
            Listed as <span className="font-mono">{finding.matchedAs}</span>
            {finding.mayContain ? ", in the may-contain shades" : `, number ${finding.position + 1}`}
          </span>
        </span>
        {finding.personal && (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-high-soft px-2.5 py-1 text-xs font-semibold text-high sm:inline-flex">
            <UserFocusIcon size={14} weight="bold" />
            Your trigger
          </span>
        )}
        {!finding.personal && finding.presets.length > 0 && (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent sm:inline-flex">
            <SparkleIcon size={14} weight="bold" />
            Preset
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
            <p className="font-medium text-high">Matches your trigger: {finding.personalLabel}.</p>
          )}
          {finding.presets.length > 0 && (
            <p className="text-accent">
              Raised by your {finding.presets.map((p) => PRESETS_BY_ID.get(p)?.label.toLowerCase()).join(" and ")} preset.
            </p>
          )}
          <p className="text-ink-2">{finding.summary}</p>
          <div className="rounded-xl bg-surface-2 px-4 py-3">
            <p className="text-xs font-semibold text-ink">Around the eyes</p>
            <p className="mt-1 text-ink-2">{finding.description}</p>
          </div>
          {(finding.families.length > 0 || finding.regulatory) && (
            <p className="text-xs text-ink-3">
              {finding.families.map((f) => FAMILY_LABEL[f]).join(", ")}
              {finding.regulatory && <span className="block pt-1">{finding.regulatory}</span>}
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}

export function IngredientStrip({ result, title = "Full ingredient list" }: { result: AnalysisResult; title?: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-xl font-semibold tracking-tight text-ink">{title}</h3>
        <ul className="flex flex-wrap gap-3 text-xs text-ink-2" aria-label="Legend">
          {(["high", "moderate", "low", "safe"] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className={`inline-block h-3 w-5 rounded-full ${SEVERITY_META[s].bg}`} aria-hidden />
              {SEVERITY_META[s].label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 rounded-full border border-line" aria-hidden />
            Not rated
          </li>
        </ul>
      </div>
      <ol className="mt-4 flex flex-wrap gap-1.5">
        {result.ingredients.map((ingredient) => {
          const tone = ingredient.riskSeverity ? SEVERITY_META[ingredient.riskSeverity] : null;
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
