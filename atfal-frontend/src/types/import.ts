/** Shapes shared by every spreadsheet import (Atfal now; Users, Groups, ... later). */

export type ExportFormat = "xlsx" | "csv";

export type ImportRowError = {
  /** Spreadsheet row number as the user sees it in Excel (header is row 1). */
  row: number;
  name: string;
  messages: string[];
};

export type ImportPreview<TSample = Record<string, unknown>> = {
  fileName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  errors: ImportRowError[];
  sample: TSample[];
};

export type ImportResult = {
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  errors: ImportRowError[];
};
