"use client";

import { useState } from "react";
import { ArrowRight, FolderKanban, Loader2, Search, Trees } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGroupsList } from "@/hooks/use-groups";
import { useMoveStudent } from "@/hooks/use-students";
import { useParksList } from "@/hooks/use-parks";
import { ApiError } from "@/lib/api-client";
import type { StudentGroupRef } from "@/types/student";
import type { Group } from "@/types/group";

type ChangeGroupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  studentName: string;
  currentGroup: StudentGroupRef;
};

export function ChangeGroupDialog({
  open,
  onOpenChange,
  studentId,
  studentName,
  currentGroup,
}: ChangeGroupDialogProps) {
  const [selectedParkId, setSelectedParkId] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const moveMutation = useMoveStudent();

  // Reset everything on the closed-to-open transition (dialog stays mounted
  // for its close animation), adjusting state during render per this
  // codebase's pattern rather than in an effect.
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedParkId("");
    setSelectedGroup(null);
    setSearchInput("");
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const { data: parksData, isLoading: isLoadingParks } = useParksList({
    status: "active",
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const parks = parksData?.parks ?? [];
  const selectedPark = parks.find((p) => p._id === selectedParkId);

  const { data: groupsData, isLoading: isLoadingGroups } = useGroupsList({
    page: 1,
    limit: 50,
    park: selectedParkId || undefined,
    status: "active",
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });
  const groups = (groupsData?.groups ?? []).filter((g) => g._id !== currentGroup._id);

  const handleParkChange = (value: string | null) => {
    setSelectedParkId(value ?? "");
    // Changing the park invalidates the previously selected group.
    setSelectedGroup(null);
  };

  const handleConfirm = () => {
    if (!selectedGroup) return;
    moveMutation.mutate(
      { id: studentId, group: selectedGroup._id },
      {
        onSuccess: () => {
          toast.success(`${studentName} moved to ${selectedGroup.name}.`);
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change group</DialogTitle>
          <DialogDescription>
            Move {studentName} to a different group. Their historical attendance and activity records stay
            attached to them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="change-group-park">Park</Label>
          <Select value={selectedParkId} onValueChange={handleParkChange} disabled={isLoadingParks}>
            <SelectTrigger id="change-group-park" className="w-full">
              <SelectValue placeholder="Select a park">
                {(value: string | null) => {
                  const match = parks.find((p) => p._id === value);
                  return match ? `${match.city.name} / ${match.name}` : "Select a park";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {parks.map((p) => (
                <SelectItem key={p._id} value={p._id}>
                  {p.city.name} / {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedParkId && (
          <div className="space-y-1.5">
            <Label>Group</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search groups"
                className="pl-8"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border p-1">
              {isLoadingGroups ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : groups.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                  <FolderKanban className="size-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">No other eligible groups found.</p>
                </div>
              ) : (
                groups.map((g) => {
                  const active = selectedGroup?._id === g._id;
                  return (
                    <button
                      key={g._id}
                      type="button"
                      onClick={() => setSelectedGroup(g)}
                      className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors ${
                        active ? "bg-brand/10 ring-1 ring-brand/30" : "hover:bg-muted"
                      }`}
                    >
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                        <FolderKanban className="size-4" />
                      </div>
                      <span className="truncate text-sm font-medium">{g.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {selectedGroup && selectedPark && (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground uppercase">Current</span>
              <Trees className="size-3.5 text-muted-foreground" />
              <span>{currentGroup.park?.name ?? "—"}</span>
              <ArrowRight className="size-3 text-muted-foreground" />
              <span className="font-medium">{currentGroup.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-xs font-medium text-brand uppercase">New</span>
              <Trees className="size-3.5 text-brand" />
              <span>{selectedPark.name}</span>
              <ArrowRight className="size-3 text-brand" />
              <span className="font-medium text-brand">{selectedGroup.name}</span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={moveMutation.isPending}>
            Cancel
          </Button>
          <Button type="button" disabled={!selectedGroup || moveMutation.isPending} onClick={handleConfirm}>
            {moveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
            Confirm move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
