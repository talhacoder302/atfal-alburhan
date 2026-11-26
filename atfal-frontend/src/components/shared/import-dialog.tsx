"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  FileUp,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { ImportPreview, ImportResult, ImportRowError } from "@/types/import";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = [".xlsx", ".csv"];

type Noun = { singular: string; plural: string };

type ImportDialogProps<TSample> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** e.g. { singular: "student", plural: "students" } */
  noun: Noun;
  onDownloadTemplate: () => Promise<void>;
  onPreview: (file: File) => Promise<ImportPreview<TSample>>;
  onImport: (file: File) => Promise<ImportResult>;
  /** Called after a successful import, e.g. to refresh the list. */
  onImported?: (result: ImportResult) => void;
  /** Renders one valid row in the "ready to import" sample list. */
  renderSample?: (sample: TSample) => ReactNode;
};

function errorMessages(error: unknown): string[] {
  if (error instanceof ApiError) return error.errors?.length ? error.errors : [error.message];
  return ["Something went wrong. Please try again."];
}

function count(n: number, noun: Noun) {
  return `${n.toLocaleString()} ${n === 1 ? noun.singular : noun.plural}`;
}

function hasAcceptedExtension(file: File) {
  const name = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/** Lets the user take the error list back to Excel to fix their file. */
function downloadErrorList(errors: ImportRowError[], fileName: string) {
  const escape = (value: string | number) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    "Row,Name,Problem",
    ...errors.map((e) => [e.row, e.name, e.messages.join(" ")].map(escape).join(",")),
  ];
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileName.replace(/\.[^.]+$/, "")}-errors.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Generic spreadsheet import: download template → upload → server-side
 * preview (nothing saved) → import the valid rows. Entity specifics are
 * passed in, so the same dialog serves every importable page.
 */
export function ImportDialog<TSample>({
  open,
  onOpenChange,
  title,
  noun,
  onDownloadTemplate,
  onPreview,
  onImport,
  onImported,
  renderSample,
}: ImportDialogProps<TSample>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  // Kept in local state (not mutation.data) so `reset` is plain setState and
  // safe to call during render on the open transition below.
  const [preview, setPreview] = useState<ImportPreview<TSample> | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const templateMutation = useMutation({ mutationFn: onDownloadTemplate });
  const previewMutation = useMutation({ mutationFn: onPreview });
  const importMutation = useMutation({ mutationFn: onImport });

  const reset = () => {
    setFile(null);
    setFileErrors([]);
    setIsDragging(false);
    setPreview(null);
    setResult(null);
  };

  // Reset on the closed-to-open transition (the dialog stays mounted for its
  // close animation), adjusting state during render per this codebase's pattern.
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    reset();
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const busy = previewMutation.isPending || importMutation.isPending;

  const handleFile = (selected: File | undefined | null) => {
    if (!selected || busy) return;
    if (!hasAcceptedExtension(selected)) {
      setFileErrors(["Only .xlsx or .csv files are accepted."]);
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setFileErrors(["File is too large. The maximum size is 5 MB."]);
      return;
    }
    setFile(selected);
    setFileErrors([]);
    setPreview(null);
    setResult(null);
    previewMutation.mutate(selected, {
      onSuccess: setPreview,
      onError: (error) => {
        setFile(null);
        setFileErrors(errorMessages(error));
      },
    });
  };

  const handleDownloadTemplate = () => {
    templateMutation.mutate(undefined, {
      onError: (error) => toast.error(errorMessages(error).join(" ")),
    });
  };

  const handleImport = () => {
    if (!file) return;
    importMutation.mutate(file, {
      onSuccess: (data) => {
        setResult(data);
        toast.success(`${count(data.importedCount, noun)} imported.`);
        onImported?.(data);
      },
      onError: (error) => toast.error(errorMessages(error).join(" ")),
    });
  };

  const handleChooseAnother = () => {
    reset();
    inputRef.current?.click();
  };

  const step: "upload" | "preview" | "done" = result ? "done" : preview && file ? "preview" : "upload";

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {step === "upload" &&
              `Add many ${noun.plural} at once from an Excel or CSV file. You'll see a preview before anything is saved.`}
            {step === "preview" && "Check the results below. Only rows without errors will be imported."}
            {step === "done" && "Import finished."}
          </DialogDescription>
        </DialogHeader>

        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="hidden"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            // Clear so choosing the same (now fixed) file again still fires onChange.
            e.target.value = "";
          }}
        />

        {step === "upload" && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold ring-1 ring-border">
                  1
                </span>
                <div>
                  <p className="text-sm font-medium">Download the template</p>
                  <p className="text-xs text-muted-foreground">
                    It has the right columns, dropdowns, and a list of the groups you can import into.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                disabled={templateMutation.isPending}
                className="shrink-0"
              >
                {templateMutation.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                Template
              </Button>
            </div>

            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold ring-1 ring-border">
                2
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex min-h-36 flex-1 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors",
                  "hover:border-brand/60 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isDragging ? "border-brand bg-brand/5" : "border-border",
                  busy && "pointer-events-none opacity-70"
                )}
              >
                {previewMutation.isPending ? (
                  <>
                    <Loader2 className="size-6 animate-spin text-muted-foreground" />
                    <p className="text-sm font-medium">Checking {file?.name}…</p>
                  </>
                ) : (
                  <>
                    <FileUp className="size-6 text-muted-foreground" />
                    <p className="text-sm font-medium">
                      Drop your filled file here, or <span className="text-brand underline-offset-2 hover:underline">browse</span>
                    </p>
                    <p className="text-xs text-muted-foreground">.xlsx or .csv · up to 2,000 rows · max 5 MB</p>
                  </>
                )}
              </button>
            </div>

            {fileErrors.length > 0 && (
              <Alert variant="destructive">
                <CircleAlert className="size-4" />
                <AlertDescription>
                  <ul className="space-y-0.5">
                    {fileErrors.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {step === "preview" && preview && (
          <div className="min-w-0 space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <FileSpreadsheet className="size-4 shrink-0 text-success" />
                <span className="truncate font-medium">{preview.fileName}</span>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={handleChooseAnother} disabled={busy}>
                <RotateCcw className="size-3.5" />
                Choose another file
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <SummaryTile label="Rows found" value={preview.totalRows} />
              <SummaryTile label="Ready to import" value={preview.validCount} tone="success" />
              <SummaryTile label="With errors" value={preview.invalidCount} tone={preview.invalidCount ? "destructive" : undefined} />
            </div>

            {preview.errors.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    Rows with errors <span className="font-normal text-muted-foreground">— these will be skipped</span>
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => downloadErrorList(preview.errors, preview.fileName)}
                  >
                    <Download className="size-3.5" />
                    Error list
                  </Button>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border">
                  <ul className="divide-y text-sm">
                    {preview.errors.map((error) => (
                      <li key={error.row} className="flex gap-3 px-3 py-2">
                        <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                          Row {error.row}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          {error.name && <p className="truncate font-medium">{error.name}</p>}
                          {error.messages.map((message) => (
                            <p key={message} className="text-xs text-destructive">
                              {message}
                            </p>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {preview.validCount > 0 && renderSample && preview.sample.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  Ready to import
                  {preview.validCount > preview.sample.length && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      — first {preview.sample.length} of {preview.validCount.toLocaleString()}
                    </span>
                  )}
                </p>
                <ul className="divide-y rounded-lg border text-sm">
                  {preview.sample.map((sample, index) => (
                    <li key={index} className="px-3 py-2">
                      {renderSample(sample)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.validCount === 0 && (
              <Alert variant="destructive">
                <CircleAlert className="size-4" />
                <AlertDescription>
                  None of the rows can be imported. Fix the errors in your file, then choose it again.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {step === "done" && result && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-success/10">
              <CircleCheck className="size-6 text-success" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold">{count(result.importedCount, noun)} imported</p>
              {result.skippedCount > 0 && (
                <p className="text-sm text-muted-foreground">
                  {result.skippedCount.toLocaleString()} {result.skippedCount === 1 ? "row was" : "rows were"} skipped
                  because of errors.
                </p>
              )}
            </div>
            {result.errors.length > 0 && file && (
              <Button type="button" variant="outline" size="sm" onClick={() => downloadErrorList(result.errors, file.name)}>
                <Download className="size-3.5" />
                Download skipped rows
              </Button>
            )}
          </div>
        )}

        <DialogFooter>
          {step === "done" ? (
            <Button type="button" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                Cancel
              </Button>
              {step === "preview" && preview && (
                <Button type="button" onClick={handleImport} disabled={busy || preview.validCount === 0}>
                  {importMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                  Import {count(preview.validCount, noun)}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "success" | "destructive";
}) {
  return (
    <div className="rounded-lg border px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "text-xl font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive"
        )}
      >
        {value.toLocaleString()}
      </p>
    </div>
  );
}
