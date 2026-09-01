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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { useClassSessions } from "@/hooks/use-attendance";
import { useClassesList } from "@/hooks/use-classes";
import { usePermission } from "@/hooks/use-permission";
import { usePark } from "@/hooks/use-parks";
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

  const initialParkId = searchParams.get("park") ?? "";
  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);
  const [selectedPark, setSelectedPark] = useState<SelectablePark | null>(null);
  const [classId, setClassId] = useState(searchParams.get("class") ?? "");

  // Deep-link support: hydrate City + Park once from a `?park=` query param
  // (only known as a bare id) without the caller having to preload anything.
  // Adjust state during render (guarded so it only fires once) rather than in
  // an effect, per this codebase's pattern.
  const { data: linkedParkData } = usePark(initialParkId && !selectedPark ? initialParkId : undefined);
  const [hydratedFromLink, setHydratedFromLink] = useState(false);
  if (linkedParkData && !selectedPark && !hydratedFromLink) {
    setHydratedFromLink(true);
    setSelectedCity({ _id: linkedParkData.park.city._id, name: linkedParkData.park.city.name });
    setSelectedPark({ _id: linkedParkData.park._id, name: linkedParkData.park.name });
  }

  const parkId = selectedPark?._id ?? "";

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

  const handleCityChange = (city: SelectableCity | null) => {
    setSelectedCity(city);
    setSelectedPark(null);
    setClassId("");
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setSelectedPark(park);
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
          Select a City, Park and Class to manage or review its attendance sessions.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="flex-1 space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">City</Label>
          <CitySelector value={selectedCity} onChange={handleCityChange} />
        </div>

        <div className="flex-1 space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Park</Label>
          <ParkSelector value={selectedPark} onChange={handleParkChange} cityId={selectedCity?._id} />
        </div>

        <div className="flex-1 space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Class</Label>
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
            {parkId ? "Select a class to view its attendance sessions." : "Select a City, Park and Class to get started."}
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
