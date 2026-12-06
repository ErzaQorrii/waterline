import { TrashIcon, UserFocusIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import type { IngredientFamily } from "../../shared/types";
import { PresetToggles } from "../components/catalog/PresetToggles";
import { TriggerForm } from "../components/catalog/TriggerForm";
import { EmptyState, InlineError, PageContainer, PageHeader, Skeleton, errorMessage } from "../components/ui";
import { FAMILY_LABEL, TRIGGER_SEVERITY_LABEL } from "../lib/labels";
import { useInvalidateProfile, useProfile, type ProfileTrigger } from "../lib/profile";
import { useTRPC } from "../lib/trpc";

const KIND_LABEL: Record<ProfileTrigger["kind"], string> = {
  ingredient: "Ingredient",
  family: "Family",
  term: "Custom term",
};

function triggerName(t: ProfileTrigger): string {
  if (t.kind === "family" && t.family) return FAMILY_LABEL[t.family as IngredientFamily] ?? t.label;
  return t.label;
}

export function ProfilePage() {
  const trpc = useTRPC();
  const profile = useProfile();
  const invalidate = useInvalidateProfile();
  const remove = useMutation(trpc.profile.removeTrigger.mutationOptions({ onSuccess: invalidate }));
  const triggers = profile.data?.triggers ?? [];

  return (
    <PageContainer>
      <PageHeader
        title="Your triggers"
        description="Everything here is checked against every product you open. Matches are flagged as Avoid, whatever the score says."
      />

      <section className="mt-12" aria-labelledby="presets-heading">
        <h2 id="presets-heading" className="text-xl font-semibold tracking-tight text-ink">
          Quick presets
        </h2>
        <p className="mt-2 max-w-[60ch] text-sm text-ink-2">
          Turn on what describes you. Presets raise the weight of matching ingredients without marking them as allergies.
        </p>
        <div className="mt-5">
          <PresetToggles />
        </div>
      </section>

      <section className="mt-14 grid gap-8 lg:grid-cols-12" aria-labelledby="triggers-heading">
        <div className="lg:col-span-7">
          <h2 id="triggers-heading" className="text-xl font-semibold tracking-tight text-ink">
            Personal triggers
          </h2>
          <div className="mt-5">
            {profile.isPending && (
              <div className="grid gap-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-2xl" />
                ))}
              </div>
            )}
            {profile.isError && <InlineError message={errorMessage(profile.error)} />}
            {profile.data && triggers.length === 0 && (
              <EmptyState
                icon={<UserFocusIcon size={22} />}
                title="No triggers yet."
                body="Add an ingredient, a whole family like fragrance, or any word to watch for."
              />
            )}
            {triggers.length > 0 && (
              <ul className="grid gap-2">
                {triggers.map((t) => (
                  <li key={t.id} className="flex items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{triggerName(t)}</p>
                      <p className="mt-0.5 text-xs text-ink-3">
                        {KIND_LABEL[t.kind]}, {TRIGGER_SEVERITY_LABEL[t.severity].toLowerCase()}
                      </p>
                      {t.notes && <p className="mt-1 text-sm text-ink-2">{t.notes}</p>}
                    </div>
                    <button
                      type="button"
                      disabled={remove.isPending && remove.variables?.id === t.id}
                      onClick={() => remove.mutate({ id: t.id })}
                      aria-label={`Remove ${triggerName(t)}`}
                      className="press grid size-9 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-high-soft hover:text-high disabled:opacity-50"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {remove.isError && (
              <div className="mt-3">
                <InlineError message={errorMessage(remove.error)} />
              </div>
            )}
          </div>
        </div>
        <div className="grid content-start gap-4 lg:col-span-5">
          <TriggerForm />
          <p className="px-1 text-xs text-ink-3">
            There are no accounts. Triggers are saved for this browser under an anonymous ID, and matched by INCI name,
            common synonyms and ingredient family.
          </p>
        </div>
      </section>
    </PageContainer>
  );
}
