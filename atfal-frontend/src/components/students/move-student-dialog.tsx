"use client";

import { useState } from "react";
import { FolderKanban, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGroupsList } from "@/hooks/use-groups";
import { useMoveStudent } from "@/hooks/use-students";
import { useStableValue } from "@/hooks/use-stable-value";
import type { Student } from "@/types/student";

type MoveStudentDialogProps = {
  student: Student | null;
  onOpenChange: (open: boolean) => void;
};

export function MoveStudentDialog({ student, onOpenChange }: MoveStudentDialogProps) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const moveMutation = useMoveStudent();
  const displayStudent = useStableValue(student);

  const { data, isLoading } = useGroupsList({
    page: 1,
    limit: 50,
    status: "active",
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });

  const groups = (data?.groups ?? []).filter((g) => g._id !== student?.group._id);

  const handleSelect = (groupId: string, groupLabel: string) => {
    if (!student) return;
    moveMutation.mutate(
      { id: student._id, group: groupId },
      {
        onSuccess: () => {
          toast.success(`${student.name} moved to ${groupLabel}.`);
          onOpenChange(false);
        },
        onError: (error) => {
          const message =
            error instanceof ApiError
              ? error.errors?.length
                ? error.errors.join(" ")
                : error.message
              : "Something went wrong. Please try again.";
          toast.error(message);
        },
      }
    );
  };

  return (
    <Dialog open={!!student} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Move {displayStudent?.name}</DialogTitle>
          <DialogDescription>
            Currently in {displayStudent?.group.name}. Select another active group to move them into.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search groups"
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
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <FolderKanban className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No other eligible groups found.</p>
            </div>
          ) : (
            groups.map((g) => (
              <button
                key={g._id}
                type="button"
                disabled={moveMutation.isPending}
                onClick={() => handleSelect(g._id, g.name)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <FolderKanban className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium leading-tight">{g.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{g.park.name}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
