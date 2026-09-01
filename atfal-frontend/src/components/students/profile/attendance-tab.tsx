"use client";

import { useState } from "react";
import Link from "next/link";
import { Baby, CalendarCheck, CalendarDays, CheckCircle2, UserMinus, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useStudentAnalytics } from "@/hooks/use-analytics";
import { ATTENDANCE_STATUSES, ATTENDANCE_STATUS_BADGE_STYLES, ATTENDANCE_STATUS_LABELS, type AttendanceStatus } from "@/lib/attendance";
import type { AnalyticsDateRangeParams } from "@/types/analytics";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AttendanceTab({ studentId }: { studentId: string }) {
  const [range, setRange] = useState<AnalyticsDateRangeParams>({});
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | "all">("all");
  const { data, isLoading } = useStudentAnalytics(studentId, range);

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[74px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const { summary, history } = data;
  const filteredHistory = statusFilter === "all" ? history : history.filter((item) => item.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Based on the existing Class Attendance system.</p>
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
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h3 className="text-sm font-semibold">Attendance history</h3>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter((value as AttendanceStatus | "all") ?? "all")}>
            <SelectTrigger size="sm" className="w-36">
              <SelectValue placeholder="All statuses">
                {(value: string | null) =>
                  value && value !== "all" ? ATTENDANCE_STATUS_LABELS[value as AttendanceStatus] : "All statuses"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {ATTENDANCE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {ATTENDANCE_STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {filteredHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <Baby className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {history.length === 0 ? "No attendance recorded in this range yet." : "No records match this status."}
            </p>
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
              {filteredHistory.map((item) => (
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
