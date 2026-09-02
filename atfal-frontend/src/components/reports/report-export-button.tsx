"use client";

import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildReportExportUrl } from "@/lib/reports-api";
import type { ReportExportFormat } from "@/types/report";

const EXPORT_ROW_CAP = 10000;

export function ReportExportButton<K extends "atfal" | "attendance" | "activities">({
  report,
  params,
  total,
  disabled,
}: {
  report: K;
  params: Record<string, unknown>;
  total: number;
  disabled?: boolean;
}) {
  const handleExport = (format: ReportExportFormat) => {
    if (total > EXPORT_ROW_CAP) {
      toast.warning(
        `Only the first ${EXPORT_ROW_CAP.toLocaleString()} rows will be exported — narrow your filters for a complete export.`
      );
    }
    const url = buildReportExportUrl(report, params as never, format);
    window.open(url, "_blank");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" disabled={disabled} />
        }
      >
        <Download className="size-3.5" />
        Export
        <ChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleExport("csv")}>
          <FileText className="size-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleExport("xlsx")}>
          <FileSpreadsheet className="size-4" />
          Export as Excel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
