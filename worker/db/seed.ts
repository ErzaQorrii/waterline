import { CATALOG } from "../../shared/catalog";
import { slugify, type BrandCategory } from "../../shared/domain";

const BRANDS: { name: string; category: BrandCategory; websiteUrl: string }[] = [
  { name: "CeraVe", category: "skincare", websiteUrl: "https://www.cerave.com" },
  { name: "La Roche-Posay", category: "skincare", websiteUrl: "https://www.laroche-posay.com" },
  { name: "Clinique", category: "both", websiteUrl: "https://www.clinique.com" },
  { name: "TIRTIR", category: "both", websiteUrl: "https://tirtir.global" },
  { name: "Rare Beauty", category: "makeup", websiteUrl: "https://www.rarebeauty.com" },
  { name: "Kosas", category: "both", websiteUrl: "https://kosas.com" },
  { name: "Beauty of Joseon", category: "skincare", websiteUrl: "https://beautyofjoseon.com" },
  { name: "The Ordinary", category: "skincare", websiteUrl: "https://theordinary.com" },
  { name: "Neutrogena", category: "skincare", websiteUrl: "https://www.neutrogena.com" },
  { name: "Maybelline New York", category: "makeup", websiteUrl: "https://www.maybelline.com" },
  { name: "L'Oréal Paris", category: "both", websiteUrl: "https://www.lorealparis.com" },
  { name: "Essence", category: "makeup", websiteUrl: "https://www.essence.eu" },
  { name: "e.l.f. Cosmetics", category: "both", websiteUrl: "https://www.elfcosmetics.com" },
  { name: "NARS", category: "makeup", websiteUrl: "https://www.narscosmetics.com" },
  { name: "Bioderma", category: "skincare", websiteUrl: "https://www.bioderma.com" },
  { name: "Avène", category: "skincare", websiteUrl: "https://www.eau-thermale-avene.com" },
  { name: "Thrive Causemetics", category: "both", websiteUrl: "https://thrivecausemetics.com" },
  { name: "COSRX", category: "skincare", websiteUrl: "https://www.cosrx.com" },
];

const q = (value: string | null | undefined) => (value == null ? "NULL" : `'${value.replace(/'/g, "''")}'`);

export function buildSeedStatements(): string[] {
  const lines: string[] = [];

  for (const brand of BRANDS) {
    const slug = slugify(brand.name);
    lines.push(
      `INSERT INTO brands (id, name, slug, category, website_url) VALUES (${q(`brand_${slug}`)}, ${q(brand.name)}, ${q(slug)}, ${q(brand.category)}, ${q(brand.websiteUrl)}) ` +
        `ON CONFLICT(slug) DO UPDATE SET name = excluded.name, category = excluded.category, website_url = excluded.website_url;`,
    );
  }

  for (const i of CATALOG) {
    lines.push(
      `INSERT INTO ingredients (id, inci_name, display_name, aliases, families, ocular_risk_category, risk_severity, summary, description) VALUES (` +
        [
          q(i.id),
          q(i.inciName),
          q(i.displayName),
          q(JSON.stringify(i.aliases)),
          q(JSON.stringify(i.families)),
          q(i.ocularRiskCategory),
          q(i.riskSeverity),
          q(i.summary),
          q(i.description),
        ].join(", ") +
        `) ON CONFLICT(id) DO UPDATE SET inci_name = excluded.inci_name, display_name = excluded.display_name, aliases = excluded.aliases, ` +
        `families = excluded.families, ocular_risk_category = excluded.ocular_risk_category, risk_severity = excluded.risk_severity, ` +
        `summary = excluded.summary, description = excluded.description;`,
    );
  }

  return lines;
}

export const SEED_COUNTS = { brands: BRANDS.length, ingredients: CATALOG.length };
