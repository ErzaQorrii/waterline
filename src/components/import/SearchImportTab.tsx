import { BarcodeIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState, type FormEvent } from "react";
import { PRODUCT_TYPE_LABEL } from "../../../shared/domain";
import { useTRPC, type RouterOutputs } from "../../lib/trpc";
import { BarcodeScanner } from "../BarcodeScanner";
import { ProductThumb } from "../ProductThumb";
import { Button, EmptyState, InlineError, Skeleton, errorMessage, inputClass } from "../ui";

export type OpenBeautyFactsResult = RouterOutputs["import"]["searchOpenBeautyFacts"][number];

export function SearchImportTab({
  initialQuery = "",
  onPick,
}: {
  initialQuery?: string;
  onPick: (result: OpenBeautyFactsResult) => void;
}) {
  const trpc = useTRPC();
  const [input, setInput] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(initialQuery.trim().length >= 2 ? initialQuery.trim() : "");
  const [validation, setValidation] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const search = useQuery(
    trpc.import.searchOpenBeautyFacts.queryOptions({ query: submitted }, { enabled: submitted.length >= 2, staleTime: 5 * 60_000 }),
  );

  const run = (value: string) => {
    const q = value.trim();
    if (q.length < 2) {
      setValidation("Type at least two characters.");
      return;
    }
    setValidation(null);
    setSubmitted(q);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run(input);
  };

  const handleDetected = useCallback((code: string) => {
    setScanning(false);
    setInput(code);
    setValidation(null);
    setSubmitted(code);
  }, []);
  const closeScanner = useCallback(() => setScanning(false), []);

  return (
    <div className="grid gap-5">
      <form onSubmit={submit} className="grid gap-1.5" role="search">
        <label htmlFor="obf-query" className="text-sm font-medium text-ink">
          Product name, brand or barcode
        </label>
        <div className="flex gap-2">
          <input
            id="obf-query"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="off"
            aria-describedby="obf-hint"
            className={`${inputClass} min-w-0 flex-1`}
          />
          <Button type="submit" variant="primary" disabled={search.isFetching}>
            <MagnifyingGlassIcon size={16} />
            Search
          </Button>
          <button
            type="button"
            onClick={() => setScanning(true)}
            aria-label="Scan a barcode with your camera"
            title="Scan a barcode"
            className="press grid size-10 shrink-0 place-items-center rounded-full border border-line text-ink hover:border-ink-3"
          >
            <BarcodeIcon size={20} />
          </button>
        </div>
        <p id="obf-hint" className="text-xs text-ink-3">
          Searches Open Beauty Facts. Picking a result fills in the form so you can review it before saving.
        </p>
        {validation && <p className="text-xs font-medium text-high">{validation}</p>}
      </form>
      {scanning && <BarcodeScanner onDetected={handleDetected} onClose={closeScanner} />}

      <div aria-live="polite">
        {search.isFetching && (
          <div className="grid gap-3" aria-label="Searching">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-11 rounded-xl" />
                <div className="grid flex-1 gap-2">
                  <Skeleton className="h-3 w-3/4 rounded-full" />
                  <Skeleton className="h-3 w-1/3 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        )}
        {!search.isFetching && search.isError && <InlineError message={errorMessage(search.error)} />}
        {!search.isFetching && search.data && search.data.length === 0 && (
          <EmptyState
            icon={<MagnifyingGlassIcon size={22} />}
            title={`Nothing found for “${submitted}”`}
            body="Try the brand plus the product type, or switch to Smart paste and enter it yourself."
          />
        )}
        {!search.isFetching && search.data && search.data.length > 0 && (
          <ul className="-mx-2 grid gap-0.5">
            {search.data.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  onClick={() => onPick(item)}
                  className="press flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2"
                >
                  <ProductThumb url={item.imageUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{item.name}</span>
                    <span className="block truncate text-xs text-ink-3">
                      {item.brand || "Unknown brand"}
                      {item.brandMatch ? " (in catalog)" : ""}, {PRODUCT_TYPE_LABEL[item.productType].toLowerCase()}
                    </span>
                  </span>
                  {!item.ingredientsText && (
                    <span className="shrink-0 rounded-full bg-mid-soft px-2.5 py-0.5 text-xs font-semibold text-mid">No list</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
