import { CheckIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { REACTION_SYMPTOMS, SHELF_STATUSES, type ReactionSymptom, type ShelfStatus } from "../../../shared/domain";
import { STATUS_META, SYMPTOM_LABEL } from "../../lib/labels";
import { useTRPC } from "../../lib/trpc";
import { Button, InlineError, Skeleton, errorMessage, inputClass } from "../ui";

export function ShelfControl({ productId }: { productId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const notesId = useId();
  const current = useQuery(trpc.shelf.forProduct.queryOptions({ productId }));
  const [status, setStatus] = useState<ShelfStatus | null>(null);
  const [symptoms, setSymptoms] = useState<ReactionSymptom[]>([]);
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (current.data === undefined) return;
    setStatus(current.data?.status ?? null);
    setSymptoms(current.data?.reactionSymptoms ?? []);
    setNotes(current.data?.notes ?? "");
  }, [current.data]);

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.shelf.forProduct.queryKey({ productId }) }),
      queryClient.invalidateQueries({ queryKey: trpc.shelf.list.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.shelf.insights.queryKey() }),
    ]);

  const upsert = useMutation(
    trpc.shelf.upsert.mutationOptions({
      onSuccess: async () => {
        setSaved(true);
        await invalidate();
      },
    }),
  );
  const remove = useMutation(trpc.shelf.remove.mutationOptions({ onSuccess: invalidate }));

  const dirty =
    status !== (current.data?.status ?? null) ||
    notes !== (current.data?.notes ?? "") ||
    symptoms.join() !== (current.data?.reactionSymptoms ?? []).join();

  useEffect(() => {
    if (dirty) setSaved(false);
  }, [dirty]);

  const toggleSymptom = (s: ReactionSymptom) =>
    setSymptoms((list) => (list.includes(s) ? list.filter((x) => x !== s) : [...list, s]));

  return (
    <section className="rounded-2xl border border-line bg-surface p-6" aria-labelledby={`${notesId}-title`}>
      <h2 id={`${notesId}-title`} className="text-lg font-semibold text-ink">
        On my shelf
      </h2>
      <p className="mt-1 text-sm text-ink-2">Track how your eyes react. Waterline uses this to spot ingredients you may be sensitive to.</p>

      {current.isPending ? (
        <Skeleton className="mt-5 h-24 rounded-2xl" />
      ) : (
        <div className="mt-5 grid gap-5">
          <fieldset>
            <legend className="text-sm font-medium text-ink">Status</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SHELF_STATUSES.map((s) => {
                const meta = STATUS_META[s];
                const on = status === s;
                return (
                  <label
                    key={s}
                    className={`press cursor-pointer rounded-2xl border px-4 py-3 has-focus-visible:ring-2 has-focus-visible:ring-accent/40 ${
                      on ? `border-transparent ${meta.bg}` : "border-line hover:border-ink-3"
                    }`}
                  >
                    <input type="radio" name={`${notesId}-status`} value={s} checked={on} onChange={() => setStatus(s)} className="sr-only" />
                    <span className={`block text-sm font-semibold ${on ? meta.text : "text-ink"}`}>{meta.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-3">{meta.hint}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {status === "reaction" && (
            <fieldset>
              <legend className="text-sm font-medium text-ink">What happened?</legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {REACTION_SYMPTOMS.map((s) => {
                  const on = symptoms.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleSymptom(s)}
                      className={`press rounded-full border px-3 py-1 text-xs ${
                        on ? "border-high bg-high-soft font-semibold text-high" : "border-line text-ink-2 hover:border-ink-3"
                      }`}
                    >
                      {SYMPTOM_LABEL[s]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="grid gap-1.5">
            <label htmlFor={notesId} className="text-sm font-medium text-ink">
              Notes
            </label>
            <textarea
              id={notesId}
              rows={3}
              value={notes}
              maxLength={1000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Stung after two hours with lenses in"
              className={`${inputClass} resize-y`}
            />
          </div>

          {(upsert.isError || remove.isError) && <InlineError message={errorMessage(upsert.error ?? remove.error)} />}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={!status || !dirty || upsert.isPending}
              onClick={() =>
                status && upsert.mutate({ productId, status, reactionSymptoms: status === "reaction" ? symptoms : [], notes })
              }
            >
              {upsert.isPending ? "Saving..." : current.data ? "Save changes" : "Add to shelf"}
            </Button>
            {current.data && (
              <Button variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate({ productId })}>
                Remove from shelf
              </Button>
            )}
            {saved && !dirty && (
              <span className="inline-flex items-center gap-1 text-sm text-low" role="status">
                <CheckIcon size={14} weight="bold" />
                Saved
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
