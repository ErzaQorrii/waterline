import { CheckIcon } from "@phosphor-icons/react";
import { PRESETS } from "../../../shared/presets";
import { togglePreset, useProfile, useSetPresets } from "../../lib/profile";

export function PresetToggles({ compact }: { compact?: boolean }) {
  const { presets, isLoading } = useProfile();
  const setPresets = useSetPresets();
  const toggle = (id: (typeof PRESETS)[number]["id"]) => setPresets.mutate({ presets: togglePreset(presets, id) });

  if (compact) {
    return (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sensitivity presets">
        {PRESETS.map((preset) => {
          const on = presets.includes(preset.id);
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={on}
              disabled={isLoading}
              title={preset.description}
              onClick={() => toggle(preset.id)}
              className={`press inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs disabled:opacity-60 ${
                on ? "border-accent bg-accent text-accent-ink" : "border-line text-ink-2 hover:border-ink-3"
              }`}
            >
              {on && <CheckIcon size={12} weight="bold" aria-hidden />}
              {preset.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-3" role="group" aria-label="Sensitivity presets">
      {PRESETS.map((preset) => {
        const on = presets.includes(preset.id);
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={on}
            disabled={isLoading}
            onClick={() => toggle(preset.id)}
            className={`press flex flex-col items-start gap-2 rounded-2xl border p-5 text-left disabled:opacity-60 ${
              on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-ink-3"
            }`}
          >
            <span className="flex w-full items-center justify-between gap-3">
              <span className="font-semibold text-ink">{preset.label}</span>
              <span
                aria-hidden
                className={`grid size-6 shrink-0 place-items-center rounded-full border ${
                  on ? "border-accent bg-accent text-accent-ink" : "border-line"
                }`}
              >
                {on && <CheckIcon size={14} weight="bold" />}
              </span>
            </span>
            <span className="text-sm text-ink-2">{preset.description}</span>
          </button>
        );
      })}
    </div>
  );
}
