import { OCULAR_CATEGORIES, type AnalysisResult } from "../../../shared/types";
import { CATEGORY_META, SEVERITY_META, VERDICT_META } from "../../lib/labels";
import { Badge } from "../ui";

export function IngredientChips({ result }: { result: AnalysisResult }) {
  const verdict = VERDICT_META[result.verdict];
  const flagged = result.findings.length;
  const personal = result.findings.filter((f) => f.personal).length;
  const categories = OCULAR_CATEGORIES.filter((c) => result.categoryCounts[c] > 0);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge tone={verdict}>{verdict.label}</Badge>
        <span className="font-mono text-sm text-ink tabular-nums">
          {result.score}
          <span className="text-ink-3"> / 100</span>
        </span>
        <span className="text-sm text-ink-2">
          {result.ingredientCount} ingredients, {flagged} flagged
          {personal > 0 && <span className="font-semibold text-high">, {personal} on your trigger list</span>}
        </span>
      </div>

      {categories.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Eye-area concerns">
          {categories.map((c) => {
            const { label, icon: Icon } = CATEGORY_META[c];
            return (
              <li key={c} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink-2">
                <Icon size={14} className="text-accent" aria-hidden />
                {label}
                <span className="font-mono text-ink">{result.categoryCounts[c]}</span>
              </li>
            );
          })}
        </ul>
      )}

      <ol className="flex flex-wrap gap-1.5" aria-label="Parsed ingredients in label order">
        {result.ingredients.map((ingredient) => {
          const tone = ingredient.riskSeverity ? SEVERITY_META[ingredient.riskSeverity] : null;
          const finding = result.findings.find((f) => f.ingredientId && f.ingredientId === ingredient.ingredientId);
          const title = [
            tone ? tone.label : "Not rated",
            ingredient.category ? CATEGORY_META[ingredient.category].label : null,
            ingredient.personal ? "On your trigger list" : null,
            ingredient.mayContain ? "May contain" : null,
          ]
            .filter(Boolean)
            .join(". ");
          return (
            <li
              key={`${ingredient.position}-${ingredient.display}`}
              title={finding ? `${title}. ${finding.description}` : title}
              className={`rounded-full px-2.5 py-1 font-mono text-xs ${
                tone ? `${tone.bg} ${tone.text} font-medium` : "border border-line text-ink-2"
              } ${ingredient.personal ? "ring-2 ring-high ring-offset-1 ring-offset-surface" : ""} ${
                ingredient.mayContain ? "opacity-75" : ""
              }`}
            >
              <span className="mr-1 text-[10px] opacity-60">{ingredient.position + 1}</span>
              {ingredient.display}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
