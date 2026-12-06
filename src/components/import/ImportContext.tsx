import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { ProductType, SourceType } from "../../../shared/domain";

const ImportDrawer = lazy(async () => ({ default: (await import("./ImportDrawer")).ImportDrawer }));

export type ImportTab = "paste" | "search" | "bulk";

export interface ImportPrefill {
  tab?: ImportTab;
  brandName?: string;
  productName?: string;
  productType?: ProductType;
  barcode?: string;
  ingredients?: string;
  sourceType?: SourceType;
  searchQuery?: string;
}

interface ImportContextValue {
  openImport: (prefill?: ImportPrefill) => void;
}

const ImportContext = createContext<ImportContextValue | null>(null);

export function ImportProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; mounted: boolean; prefill: ImportPrefill; key: number }>({
    open: false,
    mounted: false,
    prefill: {},
    key: 0,
  });
  const openImport = useCallback(
    (prefill: ImportPrefill = {}) => setState((s) => ({ open: true, mounted: true, prefill, key: s.key + 1 })),
    [],
  );
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const value = useMemo(() => ({ openImport }), [openImport]);

  return (
    <ImportContext.Provider value={value}>
      {children}
      {state.mounted && (
        <Suspense fallback={null}>
          <ImportDrawer key={state.key} open={state.open} prefill={state.prefill} onClose={close} />
        </Suspense>
      )}
    </ImportContext.Provider>
  );
}

export function useImport(): ImportContextValue {
  const ctx = useContext(ImportContext);
  if (!ctx) throw new Error("useImport must be used inside ImportProvider");
  return ctx;
}
