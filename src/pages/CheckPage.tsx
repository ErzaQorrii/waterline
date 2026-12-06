import { ArrowRightIcon, BookmarkSimpleIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { guessProductType } from "../../shared/domain";
import type { ProductSummary, UsageArea } from "../../shared/types";
import { Checker } from "../components/Checker";
import { useImport } from "../components/import/ImportContext";
import { IngredientIndex } from "../components/IngredientIndex";
import { Method } from "../components/Method";
import { Results, ResultsSkeleton } from "../components/Results";
import { Button, InlineError } from "../components/ui";
import { fetchProduct } from "../lib/api";
import { useAnalysis } from "../lib/profile";

type CheckState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; ingredients: string; product: ProductSummary | null; area: UsageArea };

const EASE = [0.16, 1, 0.3, 1] as const;

function parseArea(value: string | null): UsageArea | null {
  return value === "eye" || value === "face" || value === "rinse-off" ? value : null;
}

function writeShareUrl(product: ProductSummary | null, ingredients: string, area: UsageArea) {
  const params = new URLSearchParams({ area });
  if (product?.code && product.ingredientsText === ingredients) params.set("product", product.code);
  else if (ingredients.length <= 1500) params.set("ingredients", ingredients);
  else return;
  window.history.replaceState(window.history.state, "", `?${params}`);
}

export function CheckPage() {
  const [context, setContext] = useState<UsageArea>("eye");
  const [state, setState] = useState<CheckState>({ status: "idle" });
  const resultsRef = useRef<HTMLElement>(null);
  const bootedRef = useRef(false);
  const { openImport } = useImport();
  const result = useAnalysis(state.status === "ready" ? state.ingredients : null, state.status === "ready" ? state.area : context);

  const show = (ingredients: string, product: ProductSummary | null, area: UsageArea) => {
    setState({ status: "ready", ingredients, product, area });
    writeShareUrl(product, ingredients, area);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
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
      setState({ status: "loading" });
      fetchProduct(code)
        .then((product) => {
          if (!product.ingredientsText) {
            setState({ status: "error", message: `${product.name} has no ingredient list yet. Paste it to check.` });
            return;
          }
          const resolved = area ?? product.suggestedContext;
          setContext(resolved);
          show(product.ingredientsText, product, resolved);
        })
        .catch((e: Error) => setState({ status: "error", message: e.message }));
    } else if (ingredients) {
      show(ingredients, null, area ?? "eye");
    }
  }, []);

  const reset = () => {
    setState({ status: "idle" });
    window.history.replaceState(window.history.state, "", window.location.pathname);
    document.getElementById("check")?.scrollIntoView({ block: "start" });
  };

  const saveToCatalog = () => {
    if (state.status !== "ready") return;
    const { product, ingredients } = state;
    openImport({
      tab: "paste",
      ingredients,
      brandName: product?.brand || undefined,
      productName: product?.name,
      barcode: product?.code,
      productType: product ? guessProductType(product.name, ...product.categories) : undefined,
      sourceType: product ? "open_beauty_facts" : "manual",
    });
  };

  return (
    <>
      <section id="check" className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 md:pt-16 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="lg:col-span-6"
          >
            <h1 className="max-w-[16ch] text-4xl leading-[1.05] font-semibold tracking-tighter text-ink md:text-5xl lg:text-6xl">
              Check what your makeup puts near your eyes.
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-ink-2">
              Search a product or paste its ingredients. Waterline flags stinging, lash-line, lens and allergy risks for
              your eyes.
            </p>
            <a href="#method" className="group mt-8 inline-flex items-center gap-2 text-sm font-semibold text-accent">
              How the score works
              <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
            className="lg:col-span-6"
          >
            <Checker
              context={context}
              onContextChange={setContext}
              busy={state.status === "loading"}
              onAnalyze={(ingredients, product) => {
                const area = product?.ingredientsText ? product.suggestedContext : context;
                if (product?.ingredientsText) setContext(area);
                show(ingredients, product, area);
              }}
            />
          </motion.div>
        </div>
      </section>

      <section
        ref={resultsRef}
        id="results"
        aria-live="polite"
        className={state.status === "idle" ? "hidden" : "mx-auto max-w-7xl scroll-mt-20 px-4 pb-24 sm:px-6 lg:px-8"}
      >
        <h2 className="sr-only">Results</h2>
        {state.status === "loading" && <ResultsSkeleton />}
        {state.status === "error" && <InlineError message={state.message} />}
        {state.status === "ready" && result && (
          <Results
            result={result}
            product={state.product && { name: state.product.name, brand: state.product.brand, imageUrl: state.product.imageUrl }}
            onReset={reset}
            actions={
              <Button variant="primary" onClick={saveToCatalog}>
                <BookmarkSimpleIcon size={16} weight="bold" />
                Save to catalog
              </Button>
            }
          />
        )}
      </section>

      <section id="ingredients" className="border-t border-line bg-surface/60">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <h2 className="max-w-[22ch] text-3xl font-semibold tracking-tight text-ink md:text-4xl">
            The ingredients we watch for
          </h2>
          <p className="mt-4 max-w-[60ch] text-ink-2">
            Grouped by how they affect the eye: stinging, lash line and tear film, lash-growth drugs, contact lenses and
            allergy. Based on dermatology and ophthalmology literature and EU cosmetic regulation.
          </p>
          <div className="mt-10">
            <IngredientIndex />
          </div>
        </div>
      </section>

      <Method />
    </>
  );
}
