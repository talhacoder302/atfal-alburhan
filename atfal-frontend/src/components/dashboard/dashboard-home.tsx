"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Baby,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  CircleCheck,
  FolderKanban,
  GraduationCap,
  Trees,
  UserCog,
  Users as UsersIcon,
  UserMinus,
  XCircle,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RoleBadge } from "@/components/users/role-badge";
import { StatusIndicator } from "@/components/users/status-indicator";
import { useCurrentUser } from "@/hooks/use-auth";
import { StatCard } from "@/components/dashboard/stat-card";
import { DateRangeFilter } from "@/components/analytics/date-range-filter";
import {
  AttendanceTrendChart,
  GroupComparisonChart,
  StatusBreakdownChart,
} from "@/components/analytics/attendance-charts";
import { useOverviewAnalytics } from "@/hooks/use-analytics";
import type { AnalyticsDateRangeParams, GroupComparisonEntry } from "@/types/analytics";

function formatSessionDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function SuperAdminOverview() {
  const router = useRouter();
  const [range, setRange] = useState<AnalyticsDateRangeParams>({});
  const { data, isLoading, isFetching } = useOverviewAnalytics(range);

  const handleGroupBarClick = (entry: GroupComparisonEntry) => {
    if (!entry.cityId || !entry.parkId) return;
    router.push(`/dashboard/cities/${entry.cityId}/parks/${entry.parkId}/groups/${entry.groupId}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Attendance overview</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Program-wide stats for the selected date range.
          </p>
        </div>
        <DateRangeFilter onChange={setRange} />
      </div>

      <div
        className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-4 transition-opacity ${
          isFetching && !isLoading ? "opacity-60" : ""
        }`}
      >
        {isLoading || !data ? (
          Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-[74px] rounded-xl" />)
        ) : (
          <>
            <StatCard label="Cities" value={data.counts.cities} icon={Building2} />
            <StatCard label="Parks" value={data.counts.parks} icon={Trees} />
            <StatCard label="Groups" value={data.counts.groups} icon={FolderKanban} />
            <StatCard label="Active Atfal" value={data.counts.activeAtfal} icon={Baby} />
            <StatCard label="Murabbi" value={data.counts.murabbi} icon={GraduationCap} />
            <StatCard label="Muawin" value={data.counts.muawin} icon={UserCog} />
            <StatCard
              label="Overall attendance"
              value={`${data.attendance.percentage}%`}
              hint={`${data.attendance.totalSessions} recorded sessions`}
              icon={CalendarCheck}
            />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/60 shadow-none">
          <CardHeader>
            <CardTitle>Attendance trend</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : (
              <AttendanceTrendChart data={data.trend} />
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-none">
          <CardHeader>
            <CardTitle>Present vs Absent vs Leave</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-[180px] w-full rounded-lg" />
            ) : (
              <StatusBreakdownChart
                present={data.attendance.present}
                absent={data.attendance.absent}
                leave={data.attendance.leave}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60 shadow-none">
        <CardHeader>
          <CardTitle>Group attendance comparison</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading || !data ? (
            <Skeleton className="h-[180px] w-full rounded-lg" />
          ) : (
            <GroupComparisonChart data={data.groupComparison} onBarClick={handleGroupBarClick} />
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-none">
        <CardHeader>
          <CardTitle>Recent attendance sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading || !data ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : data.recentSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
              <CalendarDays className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No attendance sessions recorded in this range yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {data.recentSessions.map((session) => (
                <Link
                  key={session.classDateId}
                  href={`/dashboard/attendance/sessions/${session.classDateId}`}
                  className="flex flex-col gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <CalendarDays className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-tight">
                        {session.class?.name ?? "Class"} · {formatSessionDate(session.date)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {session.park?.name ?? "—"} · {session.totalAtfal}{" "}
                        {session.totalAtfal === 1 ? "student" : "students"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="size-3.5" />
                      {session.present}
                    </span>
                    <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                      <XCircle className="size-3.5" />
                      {session.absent}
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                      <UserMinus className="size-3.5" />
                      {session.leave}
                    </span>
                    <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                      {session.percentage}%
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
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
          {isSuperAdmin
            ? "Here's how the program is doing."
            : "Here's a quick overview of your account."}
        </p>
      </div>

      {isSuperAdmin ? (
        <>
          <SuperAdminOverview />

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
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Role" value={<RoleBadge role={user.role} className="text-sm" />} icon={GraduationCap} />
            <StatCard
              label="Account status"
              value={<StatusIndicator active={user.isActive} className="text-base" />}
              icon={CircleCheck}
            />
            <StatCard label="Member since" value={memberSince} icon={CalendarDays} />
          </div>

          <Card className="border-dashed border-border/60 bg-transparent shadow-none">
            <CardContent className="px-5 py-7 text-center">
              <p className="text-sm text-muted-foreground">
                Program management modules will appear here as more roles get access in
                upcoming phases.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
