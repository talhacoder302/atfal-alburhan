import { cn } from "@/lib/utils";

export function StatusIndicator({
  active,
  className,
}: {
  active: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)}>
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          active ? "bg-success" : "bg-muted-foreground/40"
        )}
      />
      <span className={active ? "font-medium text-foreground" : "text-muted-foreground"}>
        {active ? "Active" : "Inactive"}
      </span>
    </span>
  );
}
