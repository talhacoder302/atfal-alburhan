"use client";

import { useState } from "react";
import { Baby, Loader2, Search } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useStudentsList } from "@/hooks/use-students";
import { getInitials } from "@/lib/utils";
import type { Student } from "@/types/student";

type StudentPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The group being assigned into — students already in this group are hidden from the list. */
  excludeGroupId: string;
  groupName?: string;
  isAssigning?: boolean;
  onSelect: (student: Student) => void;
};

/**
 * Searchable list of existing active students, used to assign (move) an
 * already-registered Atfal into a group rather than creating a new record.
 * Students already in the target group are excluded; anyone else selected is
 * reassigned into this group via the existing move endpoint.
 */
export function StudentPickerDialog({
  open,
  onOpenChange,
  excludeGroupId,
  groupName,
  isAssigning = false,
  onSelect,
}: StudentPickerDialogProps) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  // The dialog stays mounted (for its close animation) between opens, so its
  // search text would otherwise leak into the next session — reset it on the
  // closed-to-open transition instead, adjusting state during render per this
  // codebase's pattern rather than in an effect.
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSearchInput("");
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const { data, isLoading } = useStudentsList({
    page: 1,
    limit: 50,
    status: "active",
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });

  const students = (data?.students ?? []).filter((s) => s.group?._id !== excludeGroupId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Assign Atfal</DialogTitle>
          <DialogDescription>
            Select an existing student to assign{groupName ? ` to ${groupName}` : ""}. If they already
            belong to another group, they will be moved here.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search by name or father's name"
            className="pl-8"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="max-h-72 space-y-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : students.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <Baby className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No other students found.</p>
            </div>
          ) : (
            students.map((student) => (
              <button
                key={student._id}
                type="button"
                disabled={isAssigning}
                onClick={() => onSelect(student)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
              >
                <Avatar className="size-9">
                  <AvatarFallback className="bg-muted font-medium text-muted-foreground">
                    {getInitials(student.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium leading-tight">{student.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    s/o {student.fatherName} · currently in {student.group?.name ?? "no group"}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
