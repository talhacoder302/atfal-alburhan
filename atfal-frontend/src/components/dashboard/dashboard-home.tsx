"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, CircleCheck, ShieldCheck, Users as UsersIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { RoleBadge } from "@/components/users/role-badge";
import { StatusIndicator } from "@/components/users/status-indicator";
import { useCurrentUser } from "@/hooks/use-auth";

function StatTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="border-border/60 shadow-none">
      <CardContent className="flex items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <div className="mt-1.5 truncate text-base font-semibold">{value}</div>
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
          <Icon className="size-4.5" />
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardHome() {
  const { data: user } = useCurrentUser();

  if (!user) return null;

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Welcome back, {user.name.split(" ")[0]}
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Here&apos;s a quick overview of your account.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile label="Role" value={<RoleBadge role={user.role} className="text-sm" />} icon={ShieldCheck} />
        <StatTile
          label="Account status"
          value={<StatusIndicator active={user.isActive} className="text-base" />}
          icon={CircleCheck}
        />
        <StatTile label="Member since" value={memberSince} icon={CalendarDays} />
      </div>

      {isSuperAdmin && (
        <Card className="border-border/60 shadow-none">
          <CardContent className="flex flex-col items-start gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <UsersIcon className="size-5" />
              </div>
              <div>
                <p className="text-sm font-medium">Manage application users</p>
                <p className="text-sm text-muted-foreground">
                  Add, edit, and control access for your team.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/users"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand transition-colors hover:text-brand/80"
            >
              Go to Users
              <ArrowRight className="size-3.5" />
            </Link>
          </CardContent>
        </Card>
      )}

      <Card className="border-dashed border-border/60 bg-transparent shadow-none">
        <CardContent className="px-5 py-7 text-center">
          <p className="text-sm text-muted-foreground">
            Program management modules — cities, groups, teams, students, and more — will
            appear here in upcoming phases.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
