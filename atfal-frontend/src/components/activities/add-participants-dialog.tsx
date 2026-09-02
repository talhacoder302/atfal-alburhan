"use client";

import { useState } from "react";
import { Baby, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAddParticipants, useEligibleAtfal } from "@/hooks/use-activities";
import { useGroupsList } from "@/hooks/use-groups";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError } from "@/lib/api-client";
import { getInitials } from "@/lib/utils";
import type { Activity } from "@/types/activity";

const PAGE_SIZE = 20;

type AddParticipantsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activity: Activity;
};

export function AddParticipantsDialog({ open, onOpenChange, activity }: AddParticipantsDialogProps) {
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  // The dialog stays mounted (for its close animation) between opens, so its
  // state would otherwise leak into the next session — reset it on the
  // closed-to-open transition instead, adjusting state during render per this
  // codebase's pattern rather than in an effect.
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedGroupIds([]);
    setSearchInput("");
    setSelectedStudentIds(new Set());
    setPage(1);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const { data: groupsData } = useGroupsList({
    park: activity.park?._id,
    status: "active",
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const groups = groupsData?.groups ?? [];

  const { data, isLoading, isFetching } = useEligibleAtfal(open ? activity._id : undefined, {
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    groups: selectedGroupIds.length ? selectedGroupIds : undefined,
  });
  const students = data?.students ?? [];
  const pagination = data?.pagination;

  const addMutation = useAddParticipants();

  const toggleGroup = (groupId: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId) ? prev.filter((g) => g !== groupId) : [...prev, groupId]
    );
    setPage(1);
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleAdd = () => {
    if (selectedStudentIds.size === 0) return;
    addMutation.mutate(
      { activityId: activity._id, payload: { students: [...selectedStudentIds] } },
      {
        onSuccess: () => {
          toast.success(
            `${selectedStudentIds.size} participant${selectedStudentIds.size === 1 ? "" : "s"} added successfully.`
          );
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add participants</DialogTitle>
          <DialogDescription>
            Select Groups to load their Atfal, or search directly.
            {activity.park ? ` Only Atfal in ${activity.park.name} are eligible.` : ""}
          </DialogDescription>
        </DialogHeader>

        {groups.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {groups.map((group) => {
              const active = selectedGroupIds.includes(group._id);
              return (
                <button
                  key={group._id}
                  type="button"
                  onClick={() => toggleGroup(group._id)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {group.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or father's name"
            className="pl-8"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg border p-1">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : students.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <Baby className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No eligible Atfal found.</p>
            </div>
          ) : (
            <div className={`space-y-0.5 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
              {students.map((student) => (
                <label
                  key={student._id}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
                >
                  <Checkbox
                    checked={selectedStudentIds.has(student._id)}
                    onCheckedChange={() => toggleStudent(student._id)}
                  />
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-muted text-xs font-medium text-muted-foreground">
                      {getInitials(student.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium leading-tight">{student.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      s/o {student.fatherName} · {student.group.name}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={pagination.page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={pagination.page >= pagination.totalPages || isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}

        <DialogFooter className="items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            {selectedStudentIds.size} selected
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={addMutation.isPending}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={selectedStudentIds.size === 0 || addMutation.isPending}
              onClick={handleAdd}
            >
              {addMutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Add {selectedStudentIds.size > 0 ? selectedStudentIds.size : ""} participant
              {selectedStudentIds.size === 1 ? "" : "s"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
