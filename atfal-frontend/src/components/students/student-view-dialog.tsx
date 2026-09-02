"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { StatusIndicator } from "@/components/users/status-indicator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { GENDER_LABELS } from "@/lib/gender";
import { getInitials } from "@/lib/utils";
import type { Student } from "@/types/student";

type StudentViewDialogProps = {
  student: Student | null;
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

export function StudentViewDialog({ student, onOpenChange }: StudentViewDialogProps) {
  return (
    <Dialog open={!!student} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Student details</DialogTitle>
        </DialogHeader>
        {student && (
          <div>
            <div className="flex items-center gap-3 pb-4">
              <Avatar className="size-11">
                <AvatarFallback className="bg-muted font-medium text-muted-foreground">
                  {getInitials(student.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{student.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {student.group
                    ? `${student.group.park?.name ? `${student.group.park.name} / ` : ""}${student.group.name}`
                    : "No group"}
                </p>
              </div>
            </div>
            <Separator />
            <div className="divide-y">
              <DetailRow label="Father's name" value={student.fatherName} />
              <DetailRow label="Date of birth" value={formatDate(student.dateOfBirth)} />
              <DetailRow label="Gender" value={GENDER_LABELS[student.gender]} />
              <DetailRow label="Contact number" value={student.contactNumber} />
              <DetailRow label="Address" value={student.address || "—"} />
              <DetailRow label="Status" value={<StatusIndicator active={student.isActive} />} />
              <DetailRow label="Created" value={formatDate(student.createdAt)} />
              <DetailRow label="Last updated" value={formatDate(student.updatedAt)} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
