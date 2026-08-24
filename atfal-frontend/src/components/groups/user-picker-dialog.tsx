"use client";

import { useState } from "react";
import { Loader2, Search, UserPlus } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/users/user-avatar";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUsersList } from "@/hooks/use-users";
import type { Role } from "@/lib/roles";
import type { User } from "@/types/auth";

type UserPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role;
  title: string;
  description: string;
  excludeUserIds?: string[];
  isAssigning?: boolean;
  onSelect: (user: User) => void;
};

/**
 * Searchable list of eligible (active, correct-role) users to assign as
 * Murabbi/Muawin. Selecting a row assigns immediately — no separate
 * "confirm" step, since the assignment itself is easy to undo (Change/Remove).
 */
export function UserPickerDialog({
  open,
  onOpenChange,
  role,
  title,
  description,
  excludeUserIds = [],
  isAssigning = false,
  onSelect,
}: UserPickerDialogProps) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const { data, isLoading } = useUsersList({
    page: 1,
    limit: 50,
    role,
    status: "active",
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });

  const users = (data?.users ?? []).filter((u) => !excludeUserIds.includes(u._id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search by name or email"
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
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <UserPlus className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No eligible active users found.</p>
            </div>
          ) : (
            users.map((user) => (
              <button
                key={user._id}
                type="button"
                disabled={isAssigning}
                onClick={() => onSelect(user)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
              >
                <UserAvatar name={user.name} role={user.role} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium leading-tight">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
