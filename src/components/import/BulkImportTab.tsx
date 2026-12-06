import { CheckCircleIcon, DownloadSimpleIcon, FileCsvIcon, UploadSimpleIcon, WarningIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router";
import { BULK_TEMPLATE, parseBulkInput, type RawBulkRow } from "../../../shared/csv";
import { PRODUCT_TYPE_LABEL, slugify } from "../../../shared/domain";
import { bulkRowInput, type BulkRow } from "../../../shared/schemas";
import { useTRPC } from "../../lib/trpc";
import { Badge, Button, InlineError, NEUTRAL_TONE, errorMessage, inputClass } from "../ui";

const MAX_ROWS = 500;
const CHUNK_SIZE = 100;
const MAX_FILE_BYTES = 2_000_000;

type PreviewRow =
  | { index: number; raw: RawBulkRow; state: "valid"; row: BulkRow }
  | { index: number; raw: RawBulkRow; state: "invalid"; message: string }
  | { index: number; raw: RawBulkRow; state: "repeat"; message: string };

type ServerResult = { status: "created" | "duplicate" | "error"; productId?: string; message?: string };

function validate(rows: RawBulkRow[]): PreviewRow[] {
  const seen = new Map<string, number>();
  return rows.map((raw, index) => {
    const parsed = bulkRowInput.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      const message =
        field === "productType" ? `Unknown product type “${raw.productType}”.` : (issue?.message ?? "Invalid row.");
      return { index, raw, state: "invalid", message };
    }
    const key = `${slugify(parsed.data.brand)}/${slugify(parsed.data.name)}`;
    const first = seen.get(key);
    if (first !== undefined) return { index, raw, state: "repeat", message: `Same product as row ${first + 1}.` };
    seen.set(key, index);
    return { index, raw, state: "valid", row: parsed.data };
  });
}

export function BulkImportTab({ onClose }: { onClose: () => void }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<Map<number, ServerResult> | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const deferred = useDeferredValue(text);

  const parsed = useMemo(() => (deferred.trim() ? parseBulkInput(deferred) : null), [deferred]);
  const preview = useMemo(() => (parsed?.ok ? validate(parsed.rows.slice(0, MAX_ROWS)) : []), [parsed]);
  const valid = preview.filter((r): r is Extract<PreviewRow, { state: "valid" }> => r.state === "valid");
  const tooMany = parsed?.ok && parsed.rows.length > MAX_ROWS;

  const bulk = useMutation(trpc.product.bulkCreate.mutationOptions());

  const reset = () => {
    setResults(null);
    setProgress(null);
    setImportError(null);
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileError("That file is larger than 2 MB. Split it into smaller files.");
      return;
    }
    setFileError(null);
    reset();
    setText(await file.text());
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([BULK_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "waterline-import-template.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const runImport = async () => {
    reset();
    const out = new Map<number, ServerResult>();
    setProgress({ done: 0, total: valid.length });
    try {
      for (let start = 0; start < valid.length; start += CHUNK_SIZE) {
        const batch = valid.slice(start, start + CHUNK_SIZE);
        const { results: serverResults } = await bulk.mutateAsync({ rows: batch.map((b) => b.row) });
        serverResults.forEach((r) => {
          const source = batch[r.index];
          if (source) out.set(source.index, r);
        });
        setProgress({ done: Math.min(start + batch.length, valid.length), total: valid.length });
      }
    } catch (error) {
      setImportError(errorMessage(error, "The import stopped partway. Rows already imported were kept."));
    } finally {
      setResults(new Map(out));
      setProgress(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: trpc.product.pathKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.brand.pathKey() }),
      ]);
    }
  };

  const summary = results
    ? {
        created: [...results.values()].filter((r) => r.status === "created").length,
        duplicate: [...results.values()].filter((r) => r.status === "duplicate").length,
        failed: [...results.values()].filter((r) => r.status === "error").length + preview.length - valid.length,
      }
    : null;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => fileRef.current?.click()}>
          <UploadSimpleIcon size={16} />
          Upload CSV or JSON
        </Button>
        <Button variant="ghost" onClick={downloadTemplate}>
          <DownloadSimpleIcon size={16} />
          Download template
        </Button>
        <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" className="sr-only" onChange={onFile} tabIndex={-1} aria-hidden />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="bulk-input" className="text-sm font-medium text-ink">
          Or paste rows
        </label>
        <textarea
          id="bulk-input"
          rows={7}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            reset();
          }}
          aria-describedby="bulk-hint"
          placeholder={"brand,name,product_type,barcode,ingredients\nKosas,Revealer Concealer,concealer,,\"Water, Squalane, Mica\""}
          className={`${inputClass} scroll-thin resize-y font-mono text-xs leading-relaxed`}
        />
        <p id="bulk-hint" className="text-xs text-ink-3">
          Columns: brand, name, product_type, barcode, ingredients. Quote ingredient lists that contain commas. Up to{" "}
          {MAX_ROWS} rows; new brands are created automatically.
        </p>
      </div>

      {fileError && <InlineError message={fileError} />}
      {parsed && !parsed.ok && <InlineError message={parsed.error} />}
      {tooMany && <InlineError message={`Only the first ${MAX_ROWS} rows will be imported.`} />}

      <div aria-live="polite" className="grid gap-4">
        {summary && (
          <div className="rounded-2xl bg-surface-2 px-5 py-4">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <CheckCircleIcon size={18} weight="fill" className="text-low" />
              Import finished
            </p>
            <p className="mt-1 text-sm text-ink-2">
              {summary.created} added, {summary.duplicate} already in the catalog, {summary.failed} skipped.
            </p>
            <Link to="/catalog" onClick={onClose} className="mt-3 inline-block text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Open the catalog
            </Link>
          </div>
        )}
        {importError && <InlineError message={importError} />}

        {preview.length > 0 && (
          <div className="rounded-2xl border border-line">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="flex items-center gap-2 text-sm text-ink">
                <FileCsvIcon size={18} className="text-accent" />
                {valid.length} of {preview.length} rows ready
              </p>
              {progress && (
                <p className="font-mono text-xs text-ink-2" role="status">
                  Importing {progress.done} / {progress.total}
                </p>
              )}
            </div>
            <ol className="scroll-thin max-h-80 divide-y divide-line overflow-y-auto">
              {preview.map((row) => (
                <PreviewItem key={row.index} row={row} result={results?.get(row.index)} onClose={onClose} />
              ))}
            </ol>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t border-line bg-surface px-5 py-4 sm:-mx-6 sm:px-6">
        <Button variant="primary" disabled={valid.length === 0 || Boolean(progress) || Boolean(results)} onClick={() => void runImport()}>
          {progress ? "Importing..." : valid.length > 0 ? `Import ${valid.length} ${valid.length === 1 ? "product" : "products"}` : "Import products"}
        </Button>
      </div>
    </div>
  );
}

function PreviewItem({ row, result, onClose }: { row: PreviewRow; result?: ServerResult; onClose: () => void }) {
  const title = row.raw.name || "Untitled";
  const brand = row.raw.brand || "No brand";
  let badge = <Badge tone={{ text: "text-low", bg: "bg-low-soft" }}>Ready</Badge>;
  let detail: string | null = row.state === "valid" ? PRODUCT_TYPE_LABEL[row.row.productType ?? "other"] : row.message;

  if (row.state !== "valid") {
    badge = <Badge tone={row.state === "repeat" ? NEUTRAL_TONE : { text: "text-high", bg: "bg-high-soft" }}>{row.state === "repeat" ? "Repeat" : "Error"}</Badge>;
  }
  if (result?.status === "created") badge = <Badge tone={{ text: "text-low", bg: "bg-low-soft" }}>Added</Badge>;
  if (result?.status === "duplicate") badge = <Badge tone={NEUTRAL_TONE}>Already there</Badge>;
  if (result?.status === "error") {
    badge = <Badge tone={{ text: "text-high", bg: "bg-high-soft" }}>Failed</Badge>;
    detail = result.message ?? "Could not import.";
  }

  return (
    <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
      <span className="w-8 shrink-0 font-mono text-xs text-ink-3">{row.index + 1}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">
          {result?.productId ? (
            <Link to={`/products/${result.productId}`} onClick={onClose} className="hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </span>
        <span className={`flex items-center gap-1 truncate text-xs ${row.state === "invalid" || result?.status === "error" ? "text-high" : "text-ink-3"}`}>
          {(row.state === "invalid" || result?.status === "error") && <WarningIcon size={12} className="shrink-0" />}
          {brand}
          {detail ? `, ${detail}` : ""}
        </span>
      </span>
      {badge}
    </li>
  );
}
