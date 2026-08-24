"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { RoleBadge } from "@/components/users/role-badge";
import { StatusIndicator } from "@/components/users/status-indicator";
import { UserAvatar } from "@/components/users/user-avatar";
import type { User } from "@/types/user";

type UserViewDialogProps = {
  user: User | null;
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

export function UserViewDialog({ user, onOpenChange }: UserViewDialogProps) {
  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>User details</DialogTitle>
        </DialogHeader>
        {user && (
          <div>
            <div className="flex items-center gap-3 pb-4">
              <UserAvatar name={user.name} role={user.role} className="size-11" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <Separator />
            <div className="divide-y">
              <DetailRow label="Role" value={<RoleBadge role={user.role} />} />
              <DetailRow label="Status" value={<StatusIndicator active={user.isActive} />} />
              <DetailRow
                label="Created"
                value={new Date(user.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              />
              <DetailRow
                label="Last updated"
                value={new Date(user.updatedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
