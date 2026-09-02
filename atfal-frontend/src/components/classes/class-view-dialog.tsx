"use client";

import { CalendarDays } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { StatusIndicator } from "@/components/users/status-indicator";
import { formatTime } from "@/lib/utils";
import type { Class } from "@/types/class";

type ClassViewDialogProps = {
  classItem: Class | null;
  onOpenChange: (open: boolean) => void;
};

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ClassViewDialog({ classItem, onOpenChange }: ClassViewDialogProps) {
  return (
    <Dialog open={!!classItem} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Class details</DialogTitle>
        </DialogHeader>
        {classItem && (
          <div>
            <div className="flex items-center gap-3 pb-4">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <CalendarDays className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{classItem.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {classItem.park
                    ? `${classItem.park.city?.name ? `${classItem.park.city.name} / ` : ""}${classItem.park.name}`
                    : "No park"}
                </p>
              </div>
            </div>
            <Separator />
            <div className="divide-y">
              <DetailRow
                label="Time"
                value={`${formatTime(classItem.startTime)} – ${formatTime(classItem.endTime)}`}
              />
              <DetailRow label="Location" value={classItem.park?.name || "—"} />
              <DetailRow label="Scheduled dates" value={classItem.datesCount ?? 0} />
              <DetailRow label="Description" value={classItem.description || "—"} />
              <DetailRow label="Status" value={<StatusIndicator active={classItem.isActive} />} />
              <DetailRow label="Created" value={formatDate(classItem.createdAt)} />
              <DetailRow label="Last updated" value={formatDate(classItem.updatedAt)} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
