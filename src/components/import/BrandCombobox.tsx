import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions, Label, Field as HField } from "@headlessui/react";
import { CaretUpDownIcon, CheckIcon, PlusIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { BRAND_CATEGORIES, slugify, type BrandCategory } from "../../../shared/domain";
import { useTRPC } from "../../lib/trpc";
import { inputClass } from "../ui";
import type { BrandSelection } from "./types";

const CATEGORY_LABEL: Record<BrandCategory, string> = { skincare: "Skincare", makeup: "Makeup", both: "Both" };
const MAX_OPTIONS = 8;

type Option = BrandSelection & { key: string; detail?: string };

export function BrandCombobox({
  value,
  onChange,
  error,
}: {
  value: BrandSelection | null;
  onChange: (value: BrandSelection | null) => void;
  error?: string;
}) {
  const trpc = useTRPC();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query.trim());

  const list = useQuery(
    trpc.brand.list.queryOptions(deferred ? { search: deferred } : undefined, { placeholderData: keepPreviousData }),
  );

  const pendingName = value?.kind === "new" ? value.name : null;
  const match = useQuery(
    trpc.brand.list.queryOptions({ search: pendingName ?? "" }, { enabled: Boolean(pendingName && slugify(pendingName)) }),
  );
  useEffect(() => {
    if (!pendingName) return;
    const existing = match.data?.find((b) => b.slug === slugify(pendingName));
    if (existing) onChange({ kind: "existing", id: existing.id, name: existing.name });
  }, [match.data, pendingName, onChange]);

  const options = useMemo<Option[]>(() => {
    const brands = (list.data ?? []).slice(0, MAX_OPTIONS).map<Option>((b) => ({
      kind: "existing",
      id: b.id,
      name: b.name,
      key: b.id,
      detail: b.productCount === 1 ? "1 product" : `${b.productCount} products`,
    }));
    const typed = query.trim();
    const exact = typed && (list.data ?? []).some((b) => b.slug === slugify(typed));
    if (typed && slugify(typed) && !exact) {
      brands.push({ kind: "new", name: typed, category: "both", key: `new:${typed}` });
    }
    return brands;
  }, [list.data, query]);

  return (
    <div className="grid gap-3">
      <HField className="grid gap-1.5">
        <Label className="text-sm font-medium text-ink">Brand</Label>
        <Combobox<BrandSelection | null>
          value={value}
          onChange={(next) => {
            if (!next) return onChange(null);
            onChange(
              next.kind === "existing"
                ? { kind: "existing", id: next.id, name: next.name }
                : { kind: "new", name: next.name, category: next.category },
            );
          }}
          by={(a: BrandSelection | null, b: BrandSelection | null) =>
            a && b ? (a.kind === "existing" && b.kind === "existing" ? a.id === b.id : a.name === b.name) : a === b
          }
          onClose={() => setQuery("")}
        >
          <div className="relative">
            <ComboboxInput
              className={`${inputClass} pr-10`}
              aria-invalid={error ? true : undefined}
              displayValue={(v: BrandSelection | null) => v?.name ?? ""}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brands"
              autoComplete="off"
            />
            <ComboboxButton className="absolute inset-y-0 right-0 grid w-10 place-items-center text-ink-3" aria-label="Show brands">
              <CaretUpDownIcon size={16} />
            </ComboboxButton>
          </div>
          <ComboboxOptions
            anchor={{ to: "bottom start", gap: 6 }}
            className="scroll-thin z-50 max-h-72 w-(--input-width) overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-lg empty:invisible"
          >
            {list.isPending && <p className="px-3 py-2 text-sm text-ink-3">Loading brands...</p>}
            {!list.isPending && options.length === 0 && (
              <p className="px-3 py-2 text-sm text-ink-3">Type a brand name to add it.</p>
            )}
            {options.map((option) => (
              <ComboboxOption
                key={option.key}
                value={option}
                className="group flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink data-focus:bg-surface-2"
              >
                {option.kind === "new" ? (
                  <>
                    <PlusIcon size={16} className="shrink-0 text-accent" />
                    <span className="truncate">
                      Create <span className="font-semibold">“{option.name}”</span>
                    </span>
                  </>
                ) : (
                  <>
                    <CheckIcon size={16} className="invisible shrink-0 text-accent group-data-selected:visible" />
                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                    <span className="shrink-0 text-xs text-ink-3">{option.detail}</span>
                  </>
                )}
              </ComboboxOption>
            ))}
          </ComboboxOptions>
        </Combobox>
        {error && <p className="text-xs font-medium text-high">{error}</p>}
      </HField>

      {value?.kind === "new" && (
        <fieldset className="rounded-xl bg-surface-2 px-4 py-3">
          <legend className="sr-only">New brand category</legend>
          <p className="text-xs text-ink-2">
            <span className="font-semibold text-ink">{value.name}</span> will be added as a new brand. What does it make?
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {BRAND_CATEGORIES.map((category) => (
              <label
                key={category}
                className={`press cursor-pointer rounded-full border px-3 py-1 text-xs has-focus-visible:ring-2 has-focus-visible:ring-accent/40 ${
                  value.category === category ? "border-accent bg-accent-soft font-medium text-ink" : "border-line text-ink-2 hover:border-ink-3"
                }`}
              >
                <input
                  type="radio"
                  name="new-brand-category"
                  className="sr-only"
                  checked={value.category === category}
                  onChange={() => onChange({ ...value, category })}
                />
                {CATEGORY_LABEL[category]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
