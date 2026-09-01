"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Baby,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Loader2,
  UserMinus,
  XCircle,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DateRangeFilter } from "@/components/analytics/date-range-filter";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusIndicator } from "@/components/users/status-indicator";
import { useCurrentUser } from "@/hooks/use-auth";
import { useStudentAnalytics } from "@/hooks/use-analytics";
import { ATTENDANCE_STATUS_BADGE_STYLES, ATTENDANCE_STATUS_LABELS } from "@/lib/attendance";
import { getInitials } from "@/lib/utils";
import type { AnalyticsDateRangeParams } from "@/types/analytics";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function StudentProfileView({ studentId }: { studentId: string }) {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  useEffect(() => {
    if (!isLoadingCurrentUser && currentUser && currentUser.role !== "SUPER_ADMIN") {
      router.replace("/dashboard");
    }
  }, [isLoadingCurrentUser, currentUser, router]);

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const [range, setRange] = useState<AnalyticsDateRangeParams>({});
  const { data, isLoading, isError } = useStudentAnalytics(isSuperAdmin ? studentId : undefined, range);

  if (!isSuperAdmin) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/atfal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Atfal
        </Link>
        <Alert variant="destructive">
          <AlertDescription>Student not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { student, summary, history } = data;
  const park = student.group.park;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/atfal"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Atfal
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Avatar className="size-11">
            <AvatarFallback className="bg-muted font-medium text-muted-foreground">
              {getInitials(student.name)}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{student.name}</h1>
              <StatusIndicator active={student.isActive} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              s/o {student.fatherName} ·{" "}
              {park?.city?.name ? `${park.city.name} / ` : ""}
              {park?.name ? `${park.name} / ` : ""}
              {student.group.name}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base font-semibold tracking-tight">Attendance</h2>
        <DateRangeFilter onChange={setRange} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Attendance %"
          value={`${summary.percentage}%`}
          hint={`${summary.totalSessions} sessions`}
          icon={CalendarCheck}
        />
        <StatCard label="Total sessions" value={summary.totalSessions} icon={CalendarDays} />
        <StatCard label="Present" value={summary.present} icon={CheckCircle2} />
        <StatCard label="Absent" value={summary.absent} icon={XCircle} />
        <StatCard label="Leave" value={summary.leave} icon={UserMinus} />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-4">
          <h3 className="text-sm font-semibold">Attendance history</h3>
        </div>
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <Baby className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No attendance recorded in this range yet.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Date
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Class
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Park
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((item) => (
                <TableRow key={item.classDateId}>
                  <TableCell className="text-sm">{formatDate(item.date)}</TableCell>
                  <TableCell className="text-sm">
                    <Link
                      href={`/dashboard/attendance/sessions/${item.classDateId}`}
                      className="font-medium hover:text-brand hover:underline"
                    >
                      {item.class.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.park?.name ?? "—"}</TableCell>
                  <TableCell>
                    <Badge className={ATTENDANCE_STATUS_BADGE_STYLES[item.status]}>
                      {ATTENDANCE_STATUS_LABELS[item.status]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
