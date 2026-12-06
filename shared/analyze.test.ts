import { describe, expect, it } from "vitest";
import { analyze, toScore } from "./analyze";
import { parseIngredients } from "./parse";

const ESSENCE_MASCARA =
  "AQUA (WATER), CERA ALBA (BEESWAX), PARAFFIN, GLYCERYL STEARATE, ORYZA SATIVA (RICE) BRAN WAX, BUTYLENE GLYCOL, PALMITIC ACID, ACACIA SENEGAL GUM, POLYBUTENE, COPERNICIA CERIFERA CERA PHENOXYETHANOL, POTASSIUM SORBATE, CI 77499 (IRON OXIDES). (COPERNICIA CERIFERA (CARNAUBA) WAX), AMINOMETHYL PROPANOL, STEARIC ACID, VP/EICOSENE COPOLYMER, TOCOPHEROL, HYDROXYETHYLCELLULOSE, DIMETHICONE, POLYESTER-4, ETHYLHEXYLGLYCERIN, SODIUM NITRATE, cosnova Frankfurt (D-65843) - New York (NY 10003) - London (EC4A 4AB) www.essence.eu Made in Luxembourg 12 ml/0.40 fl. oz.";

describe("parseIngredients", () => {
  it("splits on commas but keeps parenthetical names together", () => {
    const parsed = parseIngredients("Ingredients: Aqua (Water), Glycerin, Parfum (Fragrance)");
    expect(parsed.map((p) => p.display)).toEqual(["Aqua (Water)", "Glycerin", "Parfum (Fragrance)"]);
    expect(parsed[2]?.candidates).toContain("fragrance");
  });

  it("marks everything after +/- as may contain", () => {
    const parsed = parseIngredients("Talc, Mica [+/- CI 77491, CI 75470]");
    expect(parsed.find((p) => p.display === "CI 75470")?.mayContain).toBe(true);
    expect(parsed.find((p) => p.display === "Talc")?.mayContain).toBe(false);
  });

  it("drops address and packaging noise from scraped labels", () => {
    const parsed = parseIngredients(ESSENCE_MASCARA);
    expect(parsed.some((p) => /www\.|made in/i.test(p.display))).toBe(false);
  });

  it("treats a sentence-ending period as a separator", () => {
    const names = parseIngredients("CI 77499 (Iron Oxides). Stearic Acid, Alcohol Denat.").map((p) => p.display);
    expect(names).toEqual(["CI 77499 (Iron Oxides)", "Stearic Acid", "Alcohol Denat"]);
  });

  it("normalises CI numbers written without a space", () => {
    expect(parseIngredients("CI77491")[0]?.candidates).toContain("ci 77491");
  });
});

describe("analyze", () => {
  it("rates a plain fragrance-free mascara as low concern", () => {
    const result = analyze({ ingredients: ESSENCE_MASCARA, context: "eye", sensitivities: [] });
    expect(result.verdict).toBe("low");
    expect(result.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining(["phenoxyethanol", "iron-oxides"]),
    );
  });

  it("flags isothiazolinones as high regardless of score", () => {
    const result = analyze({
      ingredients: "Water, Glycerin, Methylchloroisothiazolinone, Methylisothiazolinone",
      context: "rinse-off",
      sensitivities: [],
    });
    expect(result.verdict).toBe("high");
    expect(result.findings[0]?.severity).toBe(3);
  });

  it("does not confuse fatty alcohols with drying alcohol", () => {
    const result = analyze({
      ingredients: "Water, Cetearyl Alcohol, Cetyl Alcohol, Alcohol Denat.",
      context: "face",
      sensitivities: [],
    });
    const alcohol = result.findings.filter((f) => f.ruleId === "alcohol");
    expect(alcohol).toHaveLength(1);
    expect(alcohol[0]?.matchedAs).toBe("Alcohol Denat");
  });

  it("returns avoid when a finding matches the user's sensitivities", () => {
    const result = analyze({
      ingredients: "Water, Lanolin, Glycerin",
      context: "face",
      sensitivities: ["lanolin"],
    });
    expect(result.verdict).toBe("avoid");
    expect(result.findings[0]?.personal).toBe(true);
  });

  it("treats lash-growth prostaglandins as high in any context", () => {
    const result = analyze({
      ingredients: "Water, Isopropyl Cloprostenate, Biotin",
      context: "rinse-off",
      sensitivities: [],
    });
    expect(result.verdict).toBe("high");
    expect(result.findings[0]?.ruleId).toBe("prostaglandin-analogs");
  });

  it("weighs ingredients near the top of the list more heavily", () => {
    const early = analyze({ ingredients: "Parfum, Water, A, B, C, D, E, F, G, H, I, J", context: "face", sensitivities: [] });
    const late = analyze({ ingredients: "Water, A, B, C, D, E, F, G, H, I, J, Parfum", context: "face", sensitivities: [] });
    expect(early.score).toBeGreaterThan(late.score);
  });

  it("handles empty input", () => {
    const result = analyze({ ingredients: "   ", context: "eye", sensitivities: [] });
    expect(result.ingredientCount).toBe(0);
    expect(result.notes).toEqual([]);
  });
});

describe("toScore", () => {
  it("saturates below 100", () => {
    expect(toScore(0)).toBe(0);
    expect(toScore(1000)).toBe(100);
    expect(toScore(32)).toBeLessThan(50);
  });
});
