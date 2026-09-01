"use client";

import { useEffect, useState } from "react";
import { CalendarRange } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AnalyticsDateRangeParams } from "@/types/analytics";

type Preset = "today" | "week" | "month" | "custom";

const PRESET_LABELS: Record<Preset, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  custom: "Custom range",
};

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function computeRange(preset: Preset, customStart: string, customEnd: string): AnalyticsDateRangeParams {
  const today = new Date();
  if (preset === "today") {
    const iso = toISODate(today);
    return { startDate: iso, endDate: iso };
  }
  if (preset === "week") {
    const dayOfWeek = today.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);
    return { startDate: toISODate(monday), endDate: toISODate(today) };
  }
  if (preset === "month") {
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    return { startDate: toISODate(firstOfMonth), endDate: toISODate(today) };
  }
  return {
    startDate: customStart || undefined,
    endDate: customEnd || undefined,
  };
}

export function DateRangeFilter({
  onChange,
  defaultPreset = "month",
}: {
  onChange: (range: AnalyticsDateRangeParams) => void;
  defaultPreset?: Preset;
}) {
  const [preset, setPreset] = useState<Preset>(defaultPreset);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const range = computeRange(preset, customStart, customEnd);
  const startDate = range.startDate;
  const endDate = range.endDate;

  useEffect(() => {
    onChange({ startDate, endDate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2">
        <CalendarRange className="size-4 shrink-0 text-muted-foreground" />
        <Select value={preset} onValueChange={(value) => setPreset((value as Preset) ?? "month")}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue>{(value: string | null) => PRESET_LABELS[(value as Preset) ?? "month"]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(PRESET_LABELS) as Preset[]).map((key) => (
              <SelectItem key={key} value={key}>
                {PRESET_LABELS[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {preset === "custom" && (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            className="h-9 w-full sm:w-36"
            value={customStart}
            max={customEnd || undefined}
            onChange={(e) => setCustomStart(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            className="h-9 w-full sm:w-36"
            value={customEnd}
            min={customStart || undefined}
            onChange={(e) => setCustomEnd(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
