export interface RawBulkRow {
  brand: string;
  name: string;
  productType: string;
  barcode: string;
  ingredients: string;
}

export type BulkParseResult =
  | { ok: true; format: "csv" | "json"; rows: RawBulkRow[] }
  | { ok: false; error: string };

type Column = keyof RawBulkRow;

const HEADER_ALIASES: Record<string, Column> = {
  brand: "brand",
  brand_name: "brand",
  name: "name",
  product: "name",
  product_name: "name",
  product_type: "productType",
  producttype: "productType",
  type: "productType",
  barcode: "barcode",
  ean: "barcode",
  upc: "barcode",
  ingredients: "ingredients",
  inci: "ingredients",
  ingredient_list: "ingredients",
  ingredients_text: "ingredients",
};

const normalizeHeader = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"' && field.trim() === "") {
      field = "";
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const emptyRow = (): RawBulkRow => ({ brand: "", name: "", productType: "", barcode: "", ingredients: "" });

const cell = (value: unknown): string => {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(String).join(", ");
  return String(value).trim();
};

function fromJson(text: string): BulkParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That JSON could not be read. Check for missing commas or quotes." };
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { products?: unknown }).products)
      ? (data as { products: unknown[] }).products
      : null;
  if (!list) return { ok: false, error: "JSON must be an array of products, or an object with a products array." };

  const rows = list.map((item) => {
    const row = emptyRow();
    if (item && typeof item === "object") {
      for (const [key, value] of Object.entries(item as Record<string, unknown>)) {
        const column = HEADER_ALIASES[normalizeHeader(key)];
        if (column && !row[column]) row[column] = cell(value);
      }
    }
    return row;
  });
  return { ok: true, format: "json", rows };
}

function fromCsv(text: string): BulkParseResult {
  const table = parseCsv(text);
  const [header, ...body] = table;
  if (!header) return { ok: false, error: "The file is empty." };
  const columns = header.map((h) => HEADER_ALIASES[normalizeHeader(h)]);
  const missing = (["brand", "name", "ingredients"] as const).filter((c) => !columns.includes(c));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `The header row needs these columns: ${missing.join(", ")}. Download the template to see the format.`,
    };
  }
  const rows = body.map((cells) => {
    const row = emptyRow();
    columns.forEach((column, index) => {
      if (column && !row[column]) row[column] = (cells[index] ?? "").trim();
    });
    return row;
  });
  return { ok: true, format: "csv", rows };
}

export function parseBulkInput(text: string): BulkParseResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Paste CSV or JSON, or upload a file." };
  return trimmed.startsWith("[") || trimmed.startsWith("{") ? fromJson(trimmed) : fromCsv(trimmed);
}

const quote = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map(quote).join(",")).join("\r\n");
}

export const BULK_TEMPLATE = toCsv([
  ["brand", "name", "product_type", "barcode", "ingredients"],
  [
    "CeraVe",
    "Eye Repair Cream",
    "eye_cream",
    "",
    "Aqua (Water), Glycerin, Cetearyl Alcohol, Ceramide NP, Sodium Hyaluronate, Niacinamide, Phenoxyethanol",
  ],
  [
    "Essence",
    "Lash Princess False Lash Effect Mascara",
    "mascara",
    "4250947516027",
    "Aqua (Water), Cera Alba (Beeswax), Paraffin, Glyceryl Stearate, Phenoxyethanol, CI 77499 (Iron Oxides)",
  ],
]);
