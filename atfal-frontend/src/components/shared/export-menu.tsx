"use client";

import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApiError } from "@/lib/api-client";
import type { ExportFormat } from "@/types/import";

/**
 * "Export ▾" → Excel / CSV. The caller decides what gets exported (usually
 * the page's current filters); download errors such as "nothing to export"
 * are shown as a toast.
 */
export function ExportMenu({
  onExport,
  disabled,
}: {
  onExport: (format: ExportFormat) => Promise<void>;
  disabled?: boolean;
}) {
  const exportMutation = useMutation({ mutationFn: onExport });

  const handleExport = (format: ExportFormat) => {
    exportMutation.mutate(format, {
      onError: (error) => {
        toast.error(error instanceof ApiError ? error.message : "Export failed. Please try again.");
      },
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" disabled={disabled || exportMutation.isPending} />}
      >
        {exportMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
        Export
        <ChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleExport("xlsx")}>
          <FileSpreadsheet className="size-4" />
          Export as Excel
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleExport("csv")}>
          <FileText className="size-4" />
          Export as CSV
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
