"use client";

import { useState } from "react";
import { FolderKanban, Loader2, Search } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGroupsList } from "@/hooks/use-groups";
import type { Group } from "@/types/group";

type GroupPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parkId: string;
  parkName?: string;
  excludeGroupId?: string;
  onSelect: (group: Group) => void;
};

/**
 * Searchable list of a single Park's active Groups. Scoping to one Park keeps
 * this usable when a city has 100+ groups spread across many parks.
 */
export function GroupPickerDialog({
  open,
  onOpenChange,
  parkId,
  parkName,
  excludeGroupId,
  onSelect,
}: GroupPickerDialogProps) {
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

  const { data, isLoading } = useGroupsList({
    page: 1,
    limit: 50,
    park: parkId,
    status: "active",
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });

  const groups = (data?.groups ?? []).filter((g) => g._id !== excludeGroupId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Select group</DialogTitle>
          <DialogDescription>
            {parkName ? `Active groups in ${parkName}.` : "Active groups in the selected park."}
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
              <p className="text-sm text-muted-foreground">No active groups found in this park.</p>
            </div>
          ) : (
            groups.map((g) => (
              <button
                key={g._id}
                type="button"
                onClick={() => onSelect(g)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <FolderKanban className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium leading-tight">{g.name}</p>
                  {g.description && (
                    <p className="truncate text-xs text-muted-foreground">{g.description}</p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
