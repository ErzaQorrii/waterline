import { ArrowRightIcon, EyeIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { AnalysisResult, ProductSummary, SensitivityGroup, UsageArea } from "../shared/types";
import { Checker, InlineError } from "./components/Checker";
import { IngredientIndex } from "./components/IngredientIndex";
import { Method } from "./components/Method";
import { Results, ResultsSkeleton } from "./components/Results";
import { ApiError, analyzeIngredients, fetchProduct } from "./lib/api";
import { useStoredState } from "./lib/useStoredState";

type AnalysisState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; result: AnalysisResult; product: ProductSummary | null };

export default function App() {
  const [context, setContext] = useState<UsageArea>("eye");
  const [sensitivities, setSensitivities] = useStoredState<SensitivityGroup[]>("waterline:sensitivities", []);
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: "idle" });
  const resultsRef = useRef<HTMLElement>(null);
  const bootedRef = useRef(false);

  const runAnalysis = async (ingredients: string, product: ProductSummary | null, area = context) => {
    setAnalysis({ status: "loading" });
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
    try {
      const result = await analyzeIngredients({ ingredients, context: area, sensitivities });
      setAnalysis({ status: "done", result, product });
      writeShareUrl(product, ingredients, area);
    } catch (error) {
      setAnalysis({
        status: "error",
        message: error instanceof ApiError ? error.message : "The analysis failed. Please try again.",
      });
    }
  };

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const area = parseArea(params.get("area"));
    const code = params.get("product");
    const ingredients = params.get("ingredients");
    if (area) setContext(area);
    if (code && /^\d{4,20}$/.test(code)) {
      setAnalysis({ status: "loading" });
      fetchProduct(code)
        .then((product) =>
          product.ingredientsText
            ? (setContext(area ?? product.suggestedContext),
              runAnalysis(product.ingredientsText, product, area ?? product.suggestedContext))
            : setAnalysis({ status: "error", message: `${product.name} has no ingredient list yet. Paste it to check.` }),
        )
        .catch((e: Error) => setAnalysis({ status: "error", message: e.message }));
    } else if (ingredients) {
      void runAnalysis(ingredients, null, area ?? "eye");
    }
  }, []);

  const reset = () => {
    setAnalysis({ status: "idle" });
    window.history.replaceState(null, "", window.location.pathname);
    document.getElementById("check")?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="min-h-[100dvh]">
      <Nav />

      <main>
        <section id="check" className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 md:pt-16 lg:px-8 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <h1 className="max-w-[16ch] text-4xl leading-[1.05] font-semibold tracking-tighter text-ink md:text-5xl lg:text-6xl">
                Check what your makeup puts near your eyes.
              </h1>
              <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-ink-2">
                Search a product or paste its ingredient list. Waterline flags known eye irritants and allergens, and
                explains each one.
              </p>
              <a
                href="#method"
                className="group mt-8 inline-flex items-center gap-2 text-sm font-semibold text-accent"
              >
                How the score works
                <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <Checker
                context={context}
                onContextChange={setContext}
                sensitivities={sensitivities}
                onSensitivitiesChange={setSensitivities}
                busy={analysis.status === "loading"}
                onAnalyze={(ingredients, product) =>
                  runAnalysis(ingredients, product, product?.ingredientsText ? product.suggestedContext : context)
                }
              />
            </motion.div>
          </div>
        </section>

        <section
          ref={resultsRef}
          id="results"
          aria-live="polite"
          className={analysis.status === "idle" ? "hidden" : "mx-auto max-w-7xl scroll-mt-20 px-4 pb-24 sm:px-6 lg:px-8"}
        >
          <h2 className="sr-only">Results</h2>
          {analysis.status === "loading" && <ResultsSkeleton />}
          {analysis.status === "error" && <InlineError message={analysis.message} />}
          {analysis.status === "done" && (
            <Results result={analysis.result} product={analysis.product} onReset={reset} />
          )}
        </section>

        <section id="ingredients" className="border-t border-line bg-surface/60">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <h2 className="max-w-[22ch] text-3xl font-semibold tracking-tight text-ink md:text-4xl">
              The ingredients we watch for
            </h2>
            <p className="mt-4 max-w-[60ch] text-ink-2">
              Each entry is based on dermatology and ophthalmology literature, patch-test data and EU cosmetic
              regulation.
            </p>
            <div className="mt-10">
              <IngredientIndex />
            </div>
          </div>
        </section>

        <Method />
      </main>

      <Footer />
    </div>
  );
}

function parseArea(value: string | null): UsageArea | null {
  return value === "eye" || value === "face" || value === "rinse-off" ? value : null;
}

function writeShareUrl(product: ProductSummary | null, ingredients: string, area: UsageArea) {
  const params = new URLSearchParams({ area });
  if (product?.code && product.ingredientsText === ingredients) params.set("product", product.code);
  else if (ingredients.length <= 1500) params.set("ingredients", ingredients);
  else return;
  window.history.replaceState(null, "", `?${params}`);
}

function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href="#check" className="flex items-center gap-2 text-base font-semibold tracking-tight text-ink">
          <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-ink">
            <EyeIcon size={18} weight="bold" />
          </span>
          Waterline
        </a>
        <div className="flex items-center gap-1 text-sm text-ink-2 sm:gap-2">
          <a href="#check" className="rounded-full px-3 py-1.5 hover:bg-surface-2 hover:text-ink">
            Check
          </a>
          <a href="#ingredients" className="rounded-full px-3 py-1.5 hover:bg-surface-2 hover:text-ink">
            Ingredients
          </a>
          <a href="#method" className="hidden rounded-full px-3 py-1.5 hover:bg-surface-2 hover:text-ink sm:inline">
            Method
          </a>
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 text-sm text-ink-3 sm:px-6 md:grid-cols-2 lg:px-8">
        <p className="max-w-[55ch]">
          Waterline is an educational tool, not medical advice. If your eyes are painful, swollen or your vision changes,
          see a doctor or pharmacist.
        </p>
        <p className="md:text-right">
          Product data from{" "}
          <a className="underline underline-offset-4 hover:text-ink" href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">
            Open Beauty Facts
          </a>
          , available under the{" "}
          <a className="underline underline-offset-4 hover:text-ink" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">
            Open Database License
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
