import {
  BarcodeIcon,
  CaretDownIcon,
  ClipboardTextIcon,
  ImageBrokenIcon,
  MagnifyingGlassIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BarcodeScanner } from "./BarcodeScanner";
import { SENSITIVITY_GROUPS } from "../../shared/ingredients";
import type { ProductSummary, SensitivityGroup, UsageArea } from "../../shared/types";
import { ApiError, searchProducts } from "../lib/api";
import { SAMPLE_INGREDIENTS, USAGE_OPTIONS } from "../lib/labels";

type Mode = "search" | "paste";

interface CheckerProps {
  context: UsageArea;
  onContextChange: (context: UsageArea) => void;
  sensitivities: SensitivityGroup[];
  onSensitivitiesChange: (next: SensitivityGroup[]) => void;
  busy: boolean;
  onAnalyze: (ingredients: string, product: ProductSummary | null) => void;
}

export function Checker(props: CheckerProps) {
  const [mode, setMode] = useState<Mode>("search");
  const [pasted, setPasted] = useState("");
  const [missingFor, setMissingFor] = useState<ProductSummary | null>(null);

  const handleProductWithoutList = (product: ProductSummary) => {
    setMissingFor(product);
    setMode("paste");
  };

  return (
    <div className="panel-shadow rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div role="tablist" aria-label="Input method" className="grid grid-cols-2 rounded-full bg-surface-2 p-1 sm:inline-grid">
        <TabButton active={mode === "search"} onClick={() => setMode("search")} icon={<MagnifyingGlassIcon size={16} />}>
          Find product
        </TabButton>
        <TabButton active={mode === "paste"} onClick={() => setMode("paste")} icon={<ClipboardTextIcon size={16} />}>
          Paste list
        </TabButton>
      </div>

      <div className="mt-5">
        {mode === "search" ? (
          <ProductSearch
            busy={props.busy}
            onPick={(product) => {
              if (!product.ingredientsText) return handleProductWithoutList(product);
              props.onContextChange(product.suggestedContext);
              props.onAnalyze(product.ingredientsText, product);
            }}
          />
        ) : (
          <PasteForm
            value={pasted}
            onChange={setPasted}
            missingFor={missingFor}
            busy={props.busy}
            onSubmit={() => props.onAnalyze(pasted, missingFor && { ...missingFor, ingredientsText: pasted })}
          />
        )}
      </div>

      <div className="mt-6 grid gap-5 border-t border-line pt-5">
        <UsagePicker value={props.context} onChange={props.onContextChange} />
        <SensitivityPicker value={props.sensitivities} onChange={props.onSensitivitiesChange} />
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`press inline-flex items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap sm:px-4 ${
        active ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; products: ProductSummary[]; query: string };

function ProductSearch({ busy, onPick }: { busy: boolean; onPick: (p: ProductSummary) => void }) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  const [scanning, setScanning] = useState(false);

  const runSearch = async (q: string, fromScan = false) => {
    if (q.length < 2) {
      setState({ status: "error", message: "Type at least two characters." });
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: "loading" });
    try {
      const products = await searchProducts(q, controller.signal);
      setState({ status: "done", products, query: q });
      const [only] = products;
      if (fromScan && products.length === 1 && only) onPick(only);
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({ status: "error", message: error instanceof ApiError ? error.message : "Search failed." });
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void runSearch(query.trim());
  };

  const handleDetected = useCallback((code: string) => {
    setScanning(false);
    setQuery(code);
    void runSearchRef.current(code, true);
  }, []);
  const runSearchRef = useRef(runSearch);
  runSearchRef.current = runSearch;
  const closeScanner = useCallback(() => setScanning(false), []);

  return (
    <div>
      <form onSubmit={submit} className="grid gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          Product name or barcode
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. lash princess mascara"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border border-line bg-bg px-4 py-3 text-base text-ink placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
          />
          <button
            type="submit"
            disabled={state.status === "loading"}
            className="press shrink-0 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-60"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => setScanning(true)}
            aria-label="Scan a barcode with your camera"
            title="Scan a barcode"
            className="press grid size-12 shrink-0 place-items-center rounded-full border border-line text-ink hover:border-ink-3"
          >
            <BarcodeIcon size={20} />
          </button>
        </div>
        <p className="text-xs text-ink-3">Data from Open Beauty Facts, a free community database.</p>
      </form>
      {scanning && <BarcodeScanner onDetected={handleDetected} onClose={closeScanner} />}

      <div className="mt-4" aria-live="polite">
        {state.status === "loading" && <ResultSkeleton />}
        {state.status === "error" && <InlineError message={state.message} />}
        {state.status === "done" && state.products.length === 0 && (
          <div className="rounded-2xl bg-surface-2 px-4 py-5 text-sm text-ink-2">
            Nothing found for “{state.query}”. Try the brand plus product type, or paste the ingredient list instead.
          </div>
        )}
        {state.status === "done" && state.products.length > 0 && (
          <ul className="scroll-thin -mx-2 max-h-64 overflow-y-auto pr-1">
            {state.products.map((product) => (
              <li key={product.code}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPick(product)}
                  className="press flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2 disabled:opacity-60"
                >
                  <ProductThumb url={product.imageUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{product.name}</span>
                    <span className="block truncate text-xs text-ink-3">
                      {product.brand || "Unknown brand"}
                      {!product.ingredientsText && " · no ingredient list yet"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ProductThumb({ url, size = "sm" }: { url: string | null; size?: "sm" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const box = size === "sm" ? "size-11" : "size-20";
  if (!url || failed) {
    return (
      <span className={`${box} grid shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-3`}>
        <ImageBrokenIcon size={size === "sm" ? 18 : 26} />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${box} shrink-0 rounded-xl bg-white object-contain p-1`}
    />
  );
}

function ResultSkeleton() {
  return (
    <div className="grid gap-2" aria-label="Loading results">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 px-0 py-1">
          <div className="skeleton size-11 rounded-xl" />
          <div className="grid flex-1 gap-2">
            <div className="skeleton h-3 w-3/4 rounded-full" />
            <div className="skeleton h-3 w-1/3 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function InlineError({ message }: { message: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-high-soft px-4 py-3 text-sm text-high">
      <WarningIcon size={18} className="mt-0.5 shrink-0" />
      {message}
    </p>
  );
}

function PasteForm({
  value,
  onChange,
  missingFor,
  busy,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  missingFor: ProductSummary | null;
  busy: boolean;
  onSubmit: () => void;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim().length < 3) {
      setError("Paste at least one ingredient.");
      return;
    }
    setError(null);
    onSubmit();
  };

  return (
    <form onSubmit={submit} className="grid gap-2">
      {missingFor && (
        <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-ink">
          <span className="font-medium">{missingFor.name}</span> has no ingredient list in the database yet. Copy it from
          the packaging and paste it below.
        </p>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          Ingredient list
        </label>
        <button
          type="button"
          onClick={() => {
            onChange(SAMPLE_INGREDIENTS);
            setError(null);
          }}
          className="text-xs font-medium text-accent underline-offset-4 hover:underline"
        >
          Use a sample
        </button>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        placeholder="Aqua, Glycerin, Phenoxyethanol, ..."
        aria-describedby={`${id}-help`}
        aria-invalid={error ? true : undefined}
        className="scroll-thin resize-y rounded-xl border border-line bg-bg px-4 py-3 font-mono text-sm leading-relaxed text-ink placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
      />
      <p id={`${id}-help`} className="text-xs text-ink-3">
        Separate ingredients with commas, as printed on the box.
      </p>
      {error && <InlineError message={error} />}
      <button
        type="submit"
        disabled={busy}
        className="press mt-1 justify-self-start rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-60"
      >
        {busy ? "Checking..." : "Check ingredients"}
      </button>
    </form>
  );
}

function UsagePicker({ value, onChange }: { value: UsageArea; onChange: (v: UsageArea) => void }) {
  const active = USAGE_OPTIONS.find((o) => o.id === value);
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">Where will you use it?</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {USAGE_OPTIONS.map((option) => (
          <label
            key={option.id}
            className={`press cursor-pointer rounded-full border px-4 py-1.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-accent/40 ${
              value === option.id
                ? "border-accent bg-accent-soft font-medium text-ink"
                : "border-line text-ink-2 hover:border-ink-3"
            }`}
          >
            <input
              type="radio"
              name="usage"
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-3">{active?.hint}</p>
    </fieldset>
  );
}

function SensitivityPicker({
  value,
  onChange,
}: {
  value: SensitivityGroup[];
  onChange: (v: SensitivityGroup[]) => void;
}) {
  const [open, setOpen] = useState(value.length > 0);
  const panelId = useId();
  const toggle = (id: SensitivityGroup) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-left text-sm font-medium text-ink"
      >
        <span>
          Known sensitivities
          {value.length > 0 && <span className="ml-2 font-mono text-xs text-accent">{value.length} selected</span>}
        </span>
        <CaretDownIcon size={16} className={`text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="mt-2 text-xs text-ink-3">
              Pick anything a patch test or past reaction has shown. Saved on this device only.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SENSITIVITY_GROUPS.map((group) => {
                const on = value.includes(group.id);
                return (
                  <button
                    key={group.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(group.id)}
                    className={`press rounded-full border px-3 py-1 text-xs ${
                      on ? "border-accent bg-accent text-accent-ink" : "border-line text-ink-2 hover:border-ink-3"
                    }`}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
