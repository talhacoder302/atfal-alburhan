import { ShieldAlert } from "lucide-react";

/** The spec's "403 — you do not have permission" panel, shown in place of a
 * page's content when the current user lacks the permission it requires. */
export function ForbiddenState({
  message = "You do not have permission to access this resource.",
}: {
  message?: string;
}) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <ShieldAlert className="size-6" />
      </div>
      <div className="space-y-1">
        <p className="text-lg font-semibold tracking-tight">403</p>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}
