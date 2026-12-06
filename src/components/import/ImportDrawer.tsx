import { Dialog, DialogBackdrop, DialogPanel, DialogTitle, Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { ArrowRightIcon, CheckCircleIcon, ClipboardTextIcon, FileCsvIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useCallback, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "../ui";
import { BulkImportTab } from "./BulkImportTab";
import type { ImportPrefill, ImportTab } from "./ImportContext";
import { SearchImportTab, type OpenBeautyFactsResult } from "./SearchImportTab";
import { SmartPasteTab, type SaveOutcome } from "./SmartPasteTab";
import { emptyDraft, type ProductDraft } from "./types";

const TABS: { id: ImportTab; label: string; icon: ReactNode }[] = [
  { id: "paste", label: "Smart paste", icon: <ClipboardTextIcon size={16} /> },
  { id: "search", label: "Search or barcode", icon: <MagnifyingGlassIcon size={16} /> },
  { id: "bulk", label: "Bulk import", icon: <FileCsvIcon size={16} /> },
];

function draftFromPrefill(prefill: ImportPrefill): ProductDraft {
  return {
    ...emptyDraft(),
    brand: prefill.brandName?.trim() ? { kind: "new", name: prefill.brandName.trim(), category: "both" } : null,
    name: prefill.productName ?? "",
    productType: prefill.productType ?? "other",
    barcode: prefill.barcode ?? "",
    ingredients: prefill.ingredients ?? "",
    sourceType: prefill.sourceType ?? "manual",
  };
}

export function ImportDrawer({ open, prefill, onClose }: { open: boolean; prefill: ImportPrefill; onClose: () => void }) {
  const [tabIndex, setTabIndex] = useState(() => Math.max(0, TABS.findIndex((t) => t.id === (prefill.tab ?? "paste"))));
  const [draft, setDraft] = useState<ProductDraft>(() => draftFromPrefill(prefill));
  const [saved, setSaved] = useState<SaveOutcome | null>(null);

  const patchDraft = useCallback((patch: Partial<ProductDraft>) => setDraft((d) => ({ ...d, ...patch })), []);

  const pickResult = (result: OpenBeautyFactsResult) => {
    setDraft({
      ...emptyDraft(),
      brand: result.brandMatch
        ? { kind: "existing", id: result.brandMatch.id, name: result.brandMatch.name }
        : result.brand
          ? { kind: "new", name: result.brand, category: "both" }
          : null,
      name: result.name,
      productType: result.productType,
      barcode: /^\d{8,14}$/.test(result.code) ? result.code : "",
      ingredients: result.ingredientsText,
      sourceType: "open_beauty_facts",
      imageUrl: result.imageUrl,
      notice: result.ingredientsText
        ? "Filled in from Open Beauty Facts. Check the details, then save."
        : "Open Beauty Facts has no ingredient list for this product yet. Paste it from the packaging below.",
    });
    setTabIndex(0);
  };

  const addAnother = () => {
    setSaved(null);
    setDraft((d) => ({ ...emptyDraft(), brand: d.brand }));
    setTabIndex(0);
  };

  return (
    <Dialog open={open} onClose={onClose} className="relative z-40">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-ink/40 backdrop-blur-[2px] transition-opacity duration-300 ease-out data-closed:opacity-0 motion-reduce:transition-none"
      />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel
          transition
          className="flex h-full w-full flex-col bg-surface shadow-2xl transition duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] data-closed:translate-x-full motion-reduce:transition-none sm:max-w-xl sm:rounded-l-2xl sm:border-l sm:border-line"
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
            <div>
              <DialogTitle className="text-xl font-semibold tracking-tight text-ink">Add a product</DialogTitle>
              <p className="mt-1 text-sm text-ink-2">Save it to the catalog with its ingredient list and eye-area check.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="press grid size-9 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              <XIcon size={18} />
            </button>
          </div>

          {saved ? (
            <SavedState outcome={saved} onClose={onClose} onAddAnother={addAnother} />
          ) : (
            <TabGroup selectedIndex={tabIndex} onChange={setTabIndex} className="flex min-h-0 flex-1 flex-col">
              <div className="px-5 pt-5 sm:px-6">
                <TabList className="scroll-thin flex gap-1 overflow-x-auto rounded-full bg-surface-2 p-1">
                  {TABS.map((tab) => (
                    <Tab
                      key={tab.id}
                      className="press inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap text-ink-2 hover:text-ink focus:outline-none data-focus-visible:ring-2 data-focus-visible:ring-accent/40 data-selected:bg-surface data-selected:text-ink data-selected:shadow-sm"
                    >
                      {tab.icon}
                      {tab.label}
                    </Tab>
                  ))}
                </TabList>
              </div>
              <TabPanels className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pt-6 sm:px-6">
                <TabPanel className="focus:outline-none">
                  <SmartPasteTab draft={draft} onDraftChange={patchDraft} onSaved={setSaved} />
                </TabPanel>
                <TabPanel className="pb-6 focus:outline-none">
                  <SearchImportTab initialQuery={prefill.searchQuery} onPick={pickResult} />
                </TabPanel>
                <TabPanel className="focus:outline-none">
                  <BulkImportTab onClose={onClose} />
                </TabPanel>
              </TabPanels>
            </TabGroup>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

function SavedState({ outcome, onClose, onAddAnother }: { outcome: SaveOutcome; onClose: () => void; onAddAnother: () => void }) {
  const created = outcome.status === "created";
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center" role="status" aria-live="polite">
      <span className={`grid size-14 place-items-center rounded-full ${created ? "bg-low-soft text-low" : "bg-accent-soft text-accent"}`}>
        <CheckCircleIcon size={28} weight="fill" />
      </span>
      <p className="mt-5 text-lg font-semibold text-ink">{created ? "Saved to the catalog" : "Already in the catalog"}</p>
      <p className="mt-1 max-w-[40ch] text-sm text-ink-2">
        {created
          ? `${outcome.name} and its ingredient list are now in the catalog.`
          : `${outcome.name} was already added, so nothing was duplicated.`}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link
          to={`/products/${outcome.productId}`}
          onClick={onClose}
          className="press inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90"
        >
          View product
          <ArrowRightIcon size={16} />
        </Link>
        <Button onClick={onAddAnother}>Add another</Button>
      </div>
    </div>
  );
}
