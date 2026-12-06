import { ClipboardTextIcon, InfoIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useDeferredValue, useState, type FormEvent } from "react";
import { z } from "zod";
import { PRODUCT_TYPES, PRODUCT_TYPE_AREA, PRODUCT_TYPE_LABEL, type ProductType } from "../../../shared/domain";
import { productInput } from "../../../shared/schemas";
import { SAMPLE_INGREDIENTS } from "../../lib/labels";
import { useAnalysis } from "../../lib/profile";
import { useTRPC } from "../../lib/trpc";
import { Button, Field, InlineError, errorMessage, inputClass } from "../ui";
import { BrandCombobox } from "./BrandCombobox";
import { IngredientChips } from "./IngredientChips";
import { firstErrors, type BrandSelection, type FieldErrors, type ProductDraft } from "./types";

export interface SaveOutcome {
  status: "created" | "duplicate";
  productId: string;
  name: string;
}

export function SmartPasteTab({
  draft,
  onDraftChange,
  onSaved,
}: {
  draft: ProductDraft;
  onDraftChange: (patch: Partial<ProductDraft>) => void;
  onSaved: (outcome: SaveOutcome) => void;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<FieldErrors>({});
  const deferredText = useDeferredValue(draft.ingredients);
  const analysis = useAnalysis(deferredText.trim() ? deferredText : null, PRODUCT_TYPE_AREA[draft.productType]);

  const save = useMutation(
    trpc.product.create.mutationOptions({
      onSuccess: async (result) => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: trpc.product.pathKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.brand.pathKey() }),
        ]);
        onSaved({ ...result, name: draft.name.trim() });
      },
      onError: (error) => setErrors(firstErrors(error.data?.fieldErrors)),
    }),
  );

  const setBrand = useCallback((brand: BrandSelection | null) => onDraftChange({ brand }), [onDraftChange]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const payload = {
      brand: draft.brand
        ? draft.brand.kind === "existing"
          ? { id: draft.brand.id }
          : { name: draft.brand.name, category: draft.brand.category }
        : undefined,
      name: draft.name,
      productType: draft.productType,
      barcode: draft.barcode,
      rawIngredientsText: draft.ingredients,
      sourceType: draft.sourceType,
    };
    const parsed = productInput.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors = firstErrors(z.flattenError(parsed.error).fieldErrors);
      if (!draft.brand) fieldErrors.brand = "Pick a brand or create a new one.";
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const generalError = save.error && Object.keys(firstErrors(save.error.data?.fieldErrors)).length === 0 ? save.error : null;

  return (
    <form onSubmit={submit} className="grid gap-6" noValidate>
      {draft.notice && (
        <p className="flex gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm text-ink">
          <InfoIcon size={18} className="mt-0.5 shrink-0 text-accent" />
          {draft.notice}
        </p>
      )}

      <ProductFields draft={draft} onDraftChange={onDraftChange} onBrandChange={setBrand} errors={errors} />

      <div className="grid gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="import-ingredients" className="text-sm font-medium text-ink">
            Ingredient list
          </label>
          <button
            type="button"
            onClick={() => onDraftChange({ ingredients: SAMPLE_INGREDIENTS })}
            className="text-xs font-medium text-accent underline-offset-4 hover:underline"
          >
            Use a sample
          </button>
        </div>
        <textarea
          id="import-ingredients"
          rows={6}
          value={draft.ingredients}
          onChange={(e) => onDraftChange({ ingredients: e.target.value })}
          aria-invalid={errors.rawIngredientsText ? true : undefined}
          aria-describedby="import-ingredients-hint"
          placeholder="Ingredients: Aqua, Glycerin, ..."
          className={`${inputClass} scroll-thin resize-y font-mono leading-relaxed`}
        />
        <p id="import-ingredients-hint" className="text-xs text-ink-3">
          Paste it straight from a retailer or the box. Headers, bullets and “May contain” lists are handled.
        </p>
        {errors.rawIngredientsText && <p className="text-xs font-medium text-high">{errors.rawIngredientsText}</p>}
      </div>

      <section aria-live="polite" aria-label="Live preview" className="rounded-2xl border border-line bg-bg p-4">
        <h3 className="text-sm font-semibold text-ink">Preview</h3>
        <div className="mt-3">
          {analysis && analysis.ingredientCount > 0 ? (
            <IngredientChips result={analysis} />
          ) : (
            <p className="flex items-center gap-2 text-sm text-ink-3">
              <ClipboardTextIcon size={16} />
              Parsed ingredients and eye-area flags appear here as you paste.
            </p>
          )}
        </div>
      </section>

      {generalError && <InlineError message={errorMessage(generalError)} />}

      <div className="sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t border-line bg-surface px-5 py-4 sm:-mx-6 sm:px-6">
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {save.isPending ? "Saving..." : "Save to catalog"}
        </Button>
      </div>
    </form>
  );
}

function ProductFields({
  draft,
  onDraftChange,
  onBrandChange,
  errors,
}: {
  draft: ProductDraft;
  onDraftChange: (patch: Partial<ProductDraft>) => void;
  onBrandChange: (brand: BrandSelection | null) => void;
  errors: FieldErrors;
}) {
  return (
    <div className="grid gap-4">
      <BrandCombobox value={draft.brand} onChange={onBrandChange} error={errors.brand} />
      <Field label="Product name" error={errors.name}>
        {(props) => (
          <input
            {...props}
            value={draft.name}
            onChange={(e) => onDraftChange({ name: e.target.value })}
            autoComplete="off"
            className={inputClass}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product type" error={errors.productType}>
          {(props) => (
            <select
              {...props}
              value={draft.productType}
              onChange={(e) => onDraftChange({ productType: e.target.value as ProductType })}
              className={inputClass}
            >
              {PRODUCT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {PRODUCT_TYPE_LABEL[type]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Barcode (optional)" hint="EAN or UPC, 8 to 14 digits." error={errors.barcode}>
          {(props) => (
            <input
              {...props}
              value={draft.barcode}
              onChange={(e) => onDraftChange({ barcode: e.target.value.replace(/\s/g, "") })}
              inputMode="numeric"
              autoComplete="off"
              className={`${inputClass} font-mono`}
            />
          )}
        </Field>
      </div>
    </div>
  );
}
