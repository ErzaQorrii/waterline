import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { TRIGGER_SEVERITIES, type TriggerSeverity } from "../../../shared/domain";
import { INGREDIENT_FAMILIES, type IngredientFamily } from "../../../shared/types";
import { FAMILY_LABEL, SEVERITY_META, TRIGGER_SEVERITY_LABEL } from "../../lib/labels";
import { useInvalidateProfile } from "../../lib/profile";
import { useTRPC, type RouterOutputs } from "../../lib/trpc";
import { Badge, Button, InlineError, errorMessage, inputClass } from "../ui";

type Mode = "ingredient" | "family" | "term";
type Suggestion = RouterOutputs["ingredient"]["search"][number];

const MODES: { id: Mode; label: string }[] = [
  { id: "ingredient", label: "Ingredient" },
  { id: "family", label: "Family" },
  { id: "term", label: "Custom term" },
];

export function TriggerForm() {
  const trpc = useTRPC();
  const invalidate = useInvalidateProfile();
  const ids = useId();
  const [mode, setMode] = useState<Mode>("ingredient");
  const [selected, setSelected] = useState<Suggestion | null>(null);
  const [family, setFamily] = useState<IngredientFamily>("fragrance");
  const [term, setTerm] = useState("");
  const [severity, setSeverity] = useState<TriggerSeverity>("moderate");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const add = useMutation(
    trpc.profile.addTrigger.mutationOptions({
      onSuccess: async (data) => {
        setMessage(data.duplicate ? "That trigger is already on your list." : "Trigger added.");
        setSelected(null);
        setTerm("");
        setNotes("");
        await invalidate();
      },
    }),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    if (mode === "ingredient" && !selected) return setError("Pick an ingredient from the list.");
    if (mode === "term" && term.trim().length < 2) return setError("Type at least two characters.");
    setError(null);
    const target =
      mode === "ingredient" && selected
        ? { kind: "ingredient" as const, ingredientId: selected.id }
        : mode === "family"
          ? { kind: "family" as const, family }
          : { kind: "term" as const, term: term.trim() };
    add.mutate({ target, severity, notes: notes.trim() || undefined });
  };

  return (
    <form onSubmit={submit} className="grid gap-5 rounded-2xl border border-line bg-surface p-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">Add a trigger</h2>
        <p className="mt-1 text-sm text-ink-2">Something a patch test, doctor or past reaction has shown you react to.</p>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-ink">Trigger type</legend>
        <div className="mt-2 inline-flex rounded-full bg-surface-2 p-1">
          {MODES.map((m) => (
            <label
              key={m.id}
              className={`press cursor-pointer rounded-full px-3 py-1.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-accent/40 sm:px-4 ${
                mode === m.id ? "bg-surface font-medium text-ink shadow-sm" : "text-ink-2 hover:text-ink"
              }`}
            >
              <input
                type="radio"
                name={`${ids}-mode`}
                className="sr-only"
                checked={mode === m.id}
                onChange={() => {
                  setMode(m.id);
                  setError(null);
                }}
              />
              {m.label}
            </label>
          ))}
        </div>
      </fieldset>

      {mode === "ingredient" && <IngredientCombobox selected={selected} onSelect={setSelected} invalid={Boolean(error)} />}

      {mode === "family" && (
        <div className="grid gap-1.5">
          <label htmlFor={`${ids}-family`} className="text-sm font-medium text-ink">
            Ingredient family
          </label>
          <select
            id={`${ids}-family`}
            value={family}
            onChange={(e) => setFamily(e.target.value as IngredientFamily)}
            className={inputClass}
          >
            {INGREDIENT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {FAMILY_LABEL[f]}
              </option>
            ))}
          </select>
          <p className="text-xs text-ink-3">Matches every ingredient in the family, for example all fragrance allergens.</p>
        </div>
      )}

      {mode === "term" && (
        <div className="grid gap-1.5">
          <label htmlFor={`${ids}-term`} className="text-sm font-medium text-ink">
            Ingredient name or word
          </label>
          <input
            id={`${ids}-term`}
            value={term}
            maxLength={80}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="e.g. snail secretion filtrate"
            aria-invalid={error ? true : undefined}
            className={inputClass}
          />
          <p className="text-xs text-ink-3">Matched as a whole word anywhere in a label, for ingredients Waterline does not rate.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={`${ids}-severity`} className="text-sm font-medium text-ink">
            How strong was the reaction?
          </label>
          <select
            id={`${ids}-severity`}
            value={severity}
            onChange={(e) => setSeverity(e.target.value as TriggerSeverity)}
            className={inputClass}
          >
            {TRIGGER_SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {TRIGGER_SEVERITY_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${ids}-notes`} className="text-sm font-medium text-ink">
            Notes <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input
            id={`${ids}-notes`}
            value={notes}
            maxLength={400}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Positive patch test, 2025"
            className={inputClass}
          />
        </div>
      </div>

      {error && <InlineError message={error} />}
      {add.isError && <InlineError message={errorMessage(add.error)} />}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={add.isPending}>
          {add.isPending ? "Adding..." : "Add trigger"}
        </Button>
        {message && (
          <span role="status" className="inline-flex items-center gap-1 text-sm text-ink-2">
            <CheckIcon size={14} weight="bold" className="text-low" />
            {message}
          </span>
        )}
      </div>
    </form>
  );
}

function IngredientCombobox({
  selected,
  onSelect,
  invalid,
}: {
  selected: Suggestion | null;
  onSelect: (s: Suggestion | null) => void;
  invalid: boolean;
}) {
  const trpc = useTRPC();
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const deferred = useDeferredValue(query.trim());
  const results = useQuery({ ...trpc.ingredient.search.queryOptions({ q: deferred }), enabled: deferred.length > 0 });
  const options = results.data ?? [];
  const listId = `${id}-list`;

  const choose = (option: Suggestion) => {
    onSelect(option);
    setQuery("");
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (event.key === "Enter" && open && options[active]) {
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  if (selected) {
    return (
      <div className="grid gap-1.5">
        <p className="text-sm font-medium text-ink">Ingredient</p>
        <div className="flex items-center gap-3 rounded-xl border border-accent bg-accent-soft px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{selected.displayName}</p>
            <p className="truncate font-mono text-xs text-ink-3">{selected.inciName}</p>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label={`Clear ${selected.displayName}`}
            className="press grid size-8 place-items-center rounded-full text-ink-2 hover:bg-surface hover:text-ink"
          >
            <XIcon size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        Ingredient
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open && options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${id}-opt-${active}` : undefined}
        aria-invalid={invalid ? true : undefined}
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        placeholder="Search by INCI name or synonym, e.g. vitamin E"
        className={inputClass}
      />
      <p className="text-xs text-ink-3">Synonyms work too: "Vitamin E" finds Tocopherol, "Water" finds Aqua.</p>
      {open && deferred.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="panel-shadow scroll-thin absolute top-[4.6rem] right-0 left-0 z-10 max-h-72 overflow-y-auto rounded-2xl border border-line bg-surface p-1"
        >
          {results.isPending && <li className="px-3 py-2 text-sm text-ink-3">Searching...</li>}
          {results.data && options.length === 0 && (
            <li className="px-3 py-2 text-sm text-ink-3">No match. Use a custom term instead.</li>
          )}
          {options.map((option, i) => (
            <li
              key={option.id}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(option)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${i === active ? "bg-surface-2" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{option.displayName}</p>
                <p className="truncate font-mono text-xs text-ink-3">
                  {option.inciName}
                  {option.aliases.length > 0 && `, ${option.aliases.slice(0, 3).join(", ")}`}
                </p>
              </div>
              <Badge tone={SEVERITY_META[option.riskSeverity]}>{SEVERITY_META[option.riskSeverity].label}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
