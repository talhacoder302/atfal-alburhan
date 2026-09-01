"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Loader2,
  UserMinus,
  XCircle,
} from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { useClassSessions } from "@/hooks/use-attendance";
import { useClassesList } from "@/hooks/use-classes";
import { usePermission } from "@/hooks/use-permission";
import { useParksList } from "@/hooks/use-parks";
import { PERMISSIONS } from "@/lib/permissions";

function formatSessionDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AttendanceView() {
  const searchParams = useSearchParams();
  const hasAccess = usePermission(PERMISSIONS.ATTENDANCE_READ);

  const [parkId, setParkId] = useState(searchParams.get("park") ?? "");
  const [classId, setClassId] = useState(searchParams.get("class") ?? "");

  const { data: parksData } = useParksList({ status: "active", limit: 100, sortBy: "name", sortOrder: "asc" });
  const parks = parksData?.parks ?? [];

  const { data: classesData, isLoading: isLoadingClasses } = useClassesList({
    park: parkId || undefined,
    status: "active",
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const classes = parkId ? classesData?.classes ?? [] : [];

  const { data: sessionsData, isLoading: isLoadingSessions } = useClassSessions(classId || undefined);
  const sessions = sessionsData?.sessions ?? [];

  const handleParkChange = (value: string | null) => {
    setParkId(value ?? "");
    setClassId("");
  };

  if (hasAccess === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!hasAccess) {
    return <ForbiddenState />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Attendance</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Select a Park and Class to manage or review its attendance sessions.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="flex-1 space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Park</label>
          <Select value={parkId} onValueChange={handleParkChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a park">
                {(value: string | null) => {
                  const match = parks.find((p) => p._id === value);
                  return match ? `${match.city.name} / ${match.name}` : "Select a park";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {parks.map((p) => (
                <SelectItem key={p._id} value={p._id}>
                  {p.city.name} / {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex-1 space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Class</label>
          <Select value={classId} onValueChange={(v) => setClassId(v ?? "")} disabled={!parkId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={parkId ? "Select a class" : "Select a park first"}>
                {(value: string | null) => {
                  const match = classes.find((c) => c._id === value);
                  return match ? match.name : parkId ? "Select a class" : "Select a park first";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {isLoadingClasses ? (
                <div className="p-2 text-sm text-muted-foreground">Loading...</div>
              ) : classes.length === 0 ? (
                <div className="p-2 text-sm text-muted-foreground">No active classes in this park.</div>
              ) : (
                classes.map((c) => (
                  <SelectItem key={c._id} value={c._id}>
                    {c.name}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!classId ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-16 text-center">
          <CalendarCheck className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {parkId ? "Select a class to view its attendance sessions." : "Select a Park and Class to get started."}
          </p>
        </div>
      ) : isLoadingSessions ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-16 text-center">
          <CalendarDays className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            This class has no scheduled dates yet. Add dates from the Park&apos;s Classes section.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sessions.map((session) => (
            <Link
              key={session.classDate._id}
              href={`/dashboard/attendance/sessions/${session.classDate._id}`}
              className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <CalendarDays className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-medium leading-tight">{formatSessionDate(session.classDate.date)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {session.isTaken ? "Attendance taken" : "Not taken yet"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-3.5" />
                  {session.summary.present}
                </span>
                <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                  <XCircle className="size-3.5" />
                  {session.summary.absent}
                </span>
                <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                  <UserMinus className="size-3.5" />
                  {session.summary.leave}
                </span>
                <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                  {session.summary.percentage}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
