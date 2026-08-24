import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ROLE_AVATAR_STYLES, type Role } from "@/lib/roles";
import { cn, getInitials } from "@/lib/utils";

export function UserAvatar({
  name,
  role,
  className,
}: {
  name: string;
  role: string;
  className?: string;
}) {
  const style = ROLE_AVATAR_STYLES[role as Role];

  return (
    <Avatar className={cn("size-9", className)}>
      <AvatarFallback className={cn("font-medium", style ?? "bg-muted text-muted-foreground")}>
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
