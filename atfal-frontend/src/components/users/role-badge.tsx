import { ROLE_BADGE_STYLES, ROLE_LABELS, type Role } from "@/lib/roles";
import { cn } from "@/lib/utils";

export function RoleBadge({ role, className }: { role: string; className?: string }) {
  const knownRole = role as Role;
  const style = ROLE_BADGE_STYLES[knownRole];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        style ?? "bg-muted text-muted-foreground ring-border",
        className
      )}
    >
      {ROLE_LABELS[knownRole] ?? role}
    </span>
  );
}
