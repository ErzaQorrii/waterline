import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { analyze } from "../../shared/analyze";
import type { AnalysisResult, IngredientFamily, PresetId, TriggerInput, UsageArea } from "../../shared/types";
import { INGREDIENT_FAMILIES } from "../../shared/types";
import { useTRPC, type RouterOutputs } from "./trpc";

export type Profile = RouterOutputs["profile"]["get"];
export type ProfileTrigger = Profile["triggers"][number];

const LEGACY_KEY = "waterline:sensitivities";
const FAMILY_SET = new Set<string>(INGREDIENT_FAMILIES);

export function toTriggerInput(t: ProfileTrigger): TriggerInput {
  if (t.kind === "ingredient" && t.ingredientId) return { kind: "ingredient", ingredientId: t.ingredientId, label: t.label };
  if (t.kind === "family" && t.family) return { kind: "family", family: t.family, label: t.label };
  return { kind: "term", term: t.rawTerm ?? t.label, label: t.label };
}

export function useProfile() {
  const trpc = useTRPC();
  const query = useQuery(trpc.profile.get.queryOptions(undefined, { staleTime: 60_000 }));
  const triggers = useMemo(() => (query.data?.triggers ?? []).map(toTriggerInput), [query.data]);
  return { ...query, presets: query.data?.presets ?? [], triggers };
}

export function useInvalidateProfile() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: trpc.profile.get.queryKey() });
}

export function useSetPresets() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const key = trpc.profile.get.queryKey();
  return useMutation(
    trpc.profile.setPresets.mutationOptions({
      onMutate: async ({ presets }) => {
        await queryClient.cancelQueries({ queryKey: key });
        const previous = queryClient.getQueryData(key);
        if (previous) queryClient.setQueryData(key, { ...previous, presets });
        return { previous };
      },
      onError: (_error, _input, context) => {
        if (context?.previous) queryClient.setQueryData(key, context.previous);
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function togglePreset(current: PresetId[], id: PresetId): PresetId[] {
  return current.includes(id) ? current.filter((p) => p !== id) : [...current, id];
}

export function useAnalysis(ingredients: string | null | undefined, context: UsageArea): AnalysisResult | null {
  const { triggers, presets } = useProfile();
  return useMemo(
    () => (ingredients ? analyze({ ingredients, context, triggers, presets }) : null),
    [ingredients, context, triggers, presets],
  );
}

export function useMigrateLegacySensitivities() {
  const trpc = useTRPC();
  const invalidate = useInvalidateProfile();
  const add = useMutation(trpc.profile.addTrigger.mutationOptions());
  useEffect(() => {
    let legacy: string[] = [];
    try {
      legacy = JSON.parse(window.localStorage.getItem(LEGACY_KEY) ?? "[]") as string[];
      window.localStorage.removeItem(LEGACY_KEY);
    } catch {
      return;
    }
    const families = legacy.filter((f): f is IngredientFamily => FAMILY_SET.has(f));
    if (families.length === 0) return;
    void Promise.all(families.map((family) => add.mutateAsync({ target: { kind: "family", family } }))).then(invalidate);
  }, []);
}
