import { describe, expect, it } from "vitest";
import { BULK_TEMPLATE, parseBulkInput, parseCsv, toCsv } from "./csv";
import { bulkRowInput } from "./schemas";

describe("parseCsv", () => {
  it("handles quoted fields with commas, newlines and escaped quotes", () => {
    const text = 'a,b,c\r\n"1, 2","line one\nline two","say ""hi"""\r\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["1, 2", "line one\nline two", 'say "hi"'],
    ]);
  });

  it("strips a byte order mark and skips blank lines", () => {
    expect(parseCsv("﻿x,y\n\n1,2\n")).toEqual([
      ["x", "y"],
      ["1", "2"],
    ]);
  });

  it("round-trips through toCsv", () => {
    const rows = [["brand", "ingredients"], ["Kosas", 'Water, "Glycerin"\nMica']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe("parseBulkInput", () => {
  it("maps header aliases case-insensitively", () => {
    const result = parseBulkInput('Brand Name,Product,Type,EAN,INCI\nKosas,Revealer,concealer,1234567890123,"Water, Mica"');
    expect(result).toEqual({
      ok: true,
      format: "csv",
      rows: [{ brand: "Kosas", name: "Revealer", productType: "concealer", barcode: "1234567890123", ingredients: "Water, Mica" }],
    });
  });

  it("reports missing required columns", () => {
    const result = parseBulkInput("brand,name\nKosas,Revealer");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("ingredients");
  });

  it("accepts JSON arrays and products objects, joining ingredient arrays", () => {
    const array = parseBulkInput('[{"brand":"COSRX","product_name":"Snail Essence","ingredients":["Snail Secretion Filtrate","Betaine"]}]');
    expect(array).toMatchObject({ ok: true, format: "json", rows: [{ brand: "COSRX", name: "Snail Essence", ingredients: "Snail Secretion Filtrate, Betaine" }] });
    const wrapped = parseBulkInput('{"products":[{"brand":"NARS","name":"Liner","inci":"Water"}]}');
    expect(wrapped).toMatchObject({ ok: true, rows: [{ brand: "NARS", ingredients: "Water" }] });
  });

  it("rejects malformed JSON and empty input", () => {
    expect(parseBulkInput("[{").ok).toBe(false);
    expect(parseBulkInput("   ").ok).toBe(false);
  });

  it("produces a template whose rows validate", () => {
    const result = parseBulkInput(BULK_TEMPLATE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows).toHaveLength(2);
    for (const row of result.rows) expect(bulkRowInput.safeParse(row).success).toBe(true);
    expect(bulkRowInput.parse(result.rows[0]).productType).toBe("eye_cream");
  });
});
