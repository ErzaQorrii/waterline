import { describe, expect, it } from "vitest";
import { analyze, toScore } from "./analyze";
import { CATALOG } from "./catalog";
import { guessProductType, slugify } from "./domain";
import { lookupTerm, searchCatalog } from "./match";
import { parseInciList } from "./parse";

const ESSENCE_MASCARA =
  "AQUA (WATER), CERA ALBA (BEESWAX), PARAFFIN, GLYCERYL STEARATE, ORYZA SATIVA (RICE) BRAN WAX, BUTYLENE GLYCOL, PALMITIC ACID, ACACIA SENEGAL GUM, POLYBUTENE, COPERNICIA CERIFERA CERA PHENOXYETHANOL, POTASSIUM SORBATE, CI 77499 (IRON OXIDES). (COPERNICIA CERIFERA (CARNAUBA) WAX), AMINOMETHYL PROPANOL, STEARIC ACID, VP/EICOSENE COPOLYMER, TOCOPHEROL, HYDROXYETHYLCELLULOSE, DIMETHICONE, POLYESTER-4, ETHYLHEXYLGLYCERIN, SODIUM NITRATE, cosnova Frankfurt (D-65843) - New York (NY 10003) - London (EC4A 4AB) www.essence.eu Made in Luxembourg 12 ml/0.40 fl. oz.";

const names = (text: string) => parseInciList(text).map((p) => p.display);

describe("parseInciList", () => {
  it("keeps commas inside parentheses within one ingredient", () => {
    expect(names("Aqua (Water), Mica, Iron Oxides (CI 77491, CI 77492), Glycerin")).toEqual([
      "Aqua (Water)",
      "Mica",
      "Iron Oxides (CI 77491, CI 77492)",
      "Glycerin",
    ]);
  });

  it("strips retailer headers and bullets", () => {
    const text = "Ingredients:\n• Water\n• Glycerin\n• Niacinamide";
    expect(names(text)).toEqual(["Water", "Glycerin", "Niacinamide"]);
  });

  it("handles drug-facts style active and inactive sections", () => {
    const text = "Active Ingredients: Zinc Oxide 20% Inactive Ingredients: Water, Caprylic/Capric Triglyceride, Glycerin";
    expect(names(text)).toEqual(["Zinc Oxide 20%", "Water", "Caprylic/Capric Triglyceride", "Glycerin"]);
    expect(parseInciList(text)[0]?.candidates).toContain("zinc oxide");
  });

  it("joins names that wrapped onto a new line", () => {
    expect(names("Water, Sodium\nHyaluronate, Glycerin")).toEqual(["Water", "Sodium Hyaluronate", "Glycerin"]);
  });

  it("marks May Contain [+/-] sections", () => {
    const parsed = parseInciList("Talc, Mica. May Contain [+/-]: CI 77491, CI 75470");
    expect(parsed.map((p) => [p.display, p.mayContain])).toEqual([
      ["Talc", false],
      ["Mica", false],
      ["CI 77491", true],
      ["CI 75470", true],
    ]);
  });

  it("deduplicates case-insensitively while preserving order", () => {
    expect(names("Water, glycerin, WATER, Glycerin.")).toEqual(["Water", "glycerin"]);
  });

  it("drops address and packaging noise", () => {
    expect(names(ESSENCE_MASCARA).some((n) => /www\.|made in/i.test(n))).toBe(false);
  });

  it("normalises CI numbers written without a space", () => {
    expect(parseInciList("CI77491")[0]?.candidates).toContain("ci 77491");
  });
});

describe("analyze", () => {
  it("rates a plain fragrance-free mascara as low concern and tags lash-line waxes", () => {
    const result = analyze({ ingredients: ESSENCE_MASCARA, context: "eye" });
    expect(result.verdict).toBe("low");
    expect(result.categoryCounts.gland_tear_disruption).toBeGreaterThan(0);
    expect(result.findings.map((f) => f.key)).toEqual(expect.arrayContaining(["beeswax", "paraffin", "phenoxyethanol"]));
  });

  it("classifies findings into the five ocular categories", () => {
    const result = analyze({
      ingredients:
        "Water, Alcohol Denat., Retinol, Isopropyl Cloprostenate, Polyethylene Terephthalate, Methylisothiazolinone",
      context: "eye",
    });
    expect(result.categoryCounts).toEqual({
      sting_migration: 1,
      gland_tear_disruption: 1,
      prostaglandin_analog: 1,
      contact_lens_risk: 1,
      known_allergen: 1,
    });
    expect(result.verdict).toBe("high");
  });

  it("does not confuse fatty alcohols with drying alcohol", () => {
    const result = analyze({ ingredients: "Water, Cetearyl Alcohol, Cetyl Alcohol, Alcohol Denat.", context: "face" });
    const drying = result.findings.filter((f) => f.key === "alcohol-denat");
    expect(drying).toHaveLength(1);
    expect(drying[0]?.matchedAs).toBe("Alcohol Denat");
  });

  it("matches personal triggers through aliases", () => {
    const result = analyze({
      ingredients: "Water, Vitamin E, Glycerin",
      context: "face",
      triggers: [{ kind: "term", term: "tocopherol" }],
    });
    expect(result.verdict).toBe("avoid");
    expect(result.findings[0]).toMatchObject({ personal: true, name: "Vitamin E", matchedAs: "Vitamin E" });
  });

  it("matches family triggers", () => {
    const result = analyze({
      ingredients: "Water, Lavandula Angustifolia (Lavender) Oil",
      context: "face",
      triggers: [{ kind: "family", family: "essential-oils", label: "Essential oils" }],
    });
    expect(result.findings[0]).toMatchObject({ personal: true, personalLabel: "Essential oils" });
  });

  it("falls back to raw term matching for unknown ingredients", () => {
    const result = analyze({
      ingredients: "Water, Snail Secretion Filtrate",
      context: "face",
      triggers: [{ kind: "term", term: "snail secretion" }],
    });
    expect(result.verdict).toBe("avoid");
    expect(result.ingredients[1]?.personal).toBe(true);
  });

  it("boosts ingredients matched by an active preset", () => {
    const base = analyze({ ingredients: "Water, Dimethicone, Acrylates Copolymer", context: "eye" });
    const lens = analyze({ ingredients: "Water, Dimethicone, Acrylates Copolymer", context: "eye", presets: ["contact-lens"] });
    expect(lens.score).toBeGreaterThan(base.score);
    expect(lens.findings.every((f) => f.presets.includes("contact-lens"))).toBe(true);
  });

  it("treats prostaglandin analogs as high even in rinse-off context", () => {
    const result = analyze({ ingredients: "Water, Isopropyl Cloprostenate, Biotin", context: "rinse-off" });
    expect(result.verdict).toBe("high");
    expect(result.findings[0]?.category).toBe("prostaglandin_analog");
  });

  it("weighs ingredients near the top of the list more heavily", () => {
    const early = analyze({ ingredients: "Parfum, Water, A, B, C, D, E, F, G, H, I, J", context: "face" });
    const late = analyze({ ingredients: "Water, A, B, C, D, E, F, G, H, I, J, Parfum", context: "face" });
    expect(early.score).toBeGreaterThan(late.score);
  });

  it("handles empty input", () => {
    const result = analyze({ ingredients: "   ", context: "eye" });
    expect(result.ingredientCount).toBe(0);
    expect(result.notes).toEqual([]);
  });
});

describe("catalog", () => {
  it("has unique ids and INCI names", () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((i) => i.inciName)).size).toBe(CATALOG.length);
  });

  it("resolves common synonyms", () => {
    expect(lookupTerm("Vitamin E")?.id).toBe("tocopherol");
    expect(lookupTerm("water")?.id).toBe("water");
    expect(searchCatalog("lina")[0]?.id).toBe("linalool");
  });
});

describe("domain helpers", () => {
  it("slugifies brand names to prevent duplicates", () => {
    expect(slugify("La Roche-Posay")).toBe(slugify("la roche posay"));
    expect(slugify("L'Oréal Paris")).toBe("loreal-paris");
  });

  it("guesses product types", () => {
    expect(guessProductType("Lash Princess False Lash Effect Mascara")).toBe("mascara");
    expect(guessProductType("Retinol Eye Cream")).toBe("eye_cream");
    expect(guessProductType("Hydrating Facial Cleanser")).toBe("cleanser");
  });
});

describe("toScore", () => {
  it("saturates below 100", () => {
    expect(toScore(0)).toBe(0);
    expect(toScore(1000)).toBe(100);
  });
});
