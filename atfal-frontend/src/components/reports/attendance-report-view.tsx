"use client";

import { useState } from "react";
import { CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, Search, UserMinus, X, XCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/stat-card";
import { DateRangeFilter } from "@/components/analytics/date-range-filter";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { GroupSelector, type SelectableGroup } from "@/components/shared/group-selector";
import { ReportExportButton } from "@/components/reports/report-export-button";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useClassesList } from "@/hooks/use-classes";
import { useAttendanceReport } from "@/hooks/use-reports";
import { ATTENDANCE_STATUS_BADGE_STYLES, ATTENDANCE_STATUS_LABELS } from "@/lib/attendance";
import type { AnalyticsDateRangeParams } from "@/types/analytics";
import type { AttendanceStatus } from "@/lib/attendance";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        ATTENDANCE_STATUS_BADGE_STYLES[status]
      )}
    >
      {ATTENDANCE_STATUS_LABELS[status]}
    </span>
  );
}

export function AttendanceReportView() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [cityFilter, setCityFilter] = useState<SelectableCity | null>(null);
  const [parkFilter, setParkFilter] = useState<SelectablePark | null>(null);
  const [groupFilter, setGroupFilter] = useState<SelectableGroup | null>(null);
  const [classId, setClassId] = useState("");
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | "all">("all");
  const [dateRange, setDateRange] = useState<AnalyticsDateRangeParams>({});

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data: classesData } = useClassesList({
    park: parkFilter?._id,
    status: "active",
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const classes = parkFilter ? classesData?.classes ?? [] : [];

  const params = {
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    group: groupFilter?._id,
    park: !groupFilter ? parkFilter?._id : undefined,
    city: !groupFilter && !parkFilter ? cityFilter?._id : undefined,
    class: classId || undefined,
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    attendanceStatus: statusFilter,
  };

  const { data, isLoading, isFetching, isError, refetch } = useAttendanceReport(params);

  const hasActiveFilters =
    Boolean(debouncedSearch) || !!cityFilter || !!parkFilter || !!groupFilter || !!classId || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setCityFilter(null);
    setParkFilter(null);
    setGroupFilter(null);
    setClassId("");
    setStatusFilter("all");
    setPage(1);
  };

  const handleCityChange = (city: SelectableCity | null) => {
    setCityFilter(city);
    setParkFilter(null);
    setGroupFilter(null);
    setClassId("");
    setPage(1);
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setParkFilter(park);
    setGroupFilter(null);
    setClassId("");
    setPage(1);
  };

  const handleGroupChange = (group: SelectableGroup | null) => {
    setGroupFilter(group);
    setPage(1);
  };

  const rows = data?.rows ?? [];
  const pagination = data?.pagination;
  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading || !summary ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[74px] rounded-xl" />)
        ) : (
          <>
            <StatCard label="Present" value={summary.present} icon={CheckCircle2} />
            <StatCard label="Absent" value={summary.absent} icon={XCircle} />
            <StatCard label="Leave" value={summary.leave} icon={UserMinus} />
            <StatCard label="Attendance %" value={`${summary.percentage}%`} icon={CalendarCheck} />
          </>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-xl border bg-card p-1.5 shadow-sm sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by student name"
            className="border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <div className="w-full sm:w-32">
          <CitySelector value={cityFilter} onChange={handleCityChange} activeOnly={false} placeholder="All cities" />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <div className="w-full sm:w-36">
          <ParkSelector
            value={parkFilter}
            onChange={handleParkChange}
            cityId={cityFilter?._id}
            activeOnly={false}
            placeholder="All parks"
            disabledMessage="Select a city first"
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <div className="w-full sm:w-36">
          <GroupSelector
            value={groupFilter}
            onChange={handleGroupChange}
            parkId={parkFilter?._id}
            activeOnly={false}
            placeholder="All groups"
            disabledMessage="Select a park first"
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <div className="w-full sm:w-36">
          <Select
            value={classId}
            onValueChange={(v) => {
              setClassId(v ?? "");
              setPage(1);
            }}
            disabled={!parkFilter}
          >
            <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0">
              <SelectValue placeholder={parkFilter ? "All classes" : "Select a park first"}>
                {(value: string | null) => {
                  const match = classes.find((c) => c._id === value);
                  return match ? match.name : parkFilter ? "All classes" : "Select a park first";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c._id} value={c._id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter((value as AttendanceStatus | "all") ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-32">
            <SelectValue placeholder="All statuses">
              {(value: string | null) =>
                value && value !== "all" ? ATTENDANCE_STATUS_LABELS[value as AttendanceStatus] : "All statuses"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="PRESENT">Present</SelectItem>
            <SelectItem value="ABSENT">Absent</SelectItem>
            <SelectItem value="LEAVE">Leave</SelectItem>
          </SelectContent>
        </Select>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <DateRangeFilter onChange={setDateRange} defaultPreset="month" />

        {hasActiveFilters && (
          <>
            <Separator orientation="vertical" className="hidden h-6 sm:block" />
            <Button variant="ghost" size="sm" onClick={clearFilters} className="justify-start sm:justify-center">
              <X className="size-3.5" />
              Clear
            </Button>
          </>
        )}

        <div className="flex items-center gap-2 sm:ml-auto">
          {pagination && (
            <span className="hidden shrink-0 px-1 text-xs text-muted-foreground sm:inline">
              {pagination.total} {pagination.total === 1 ? "record" : "records"}
            </span>
          )}
          <ReportExportButton report="attendance" params={params} total={pagination?.total ?? 0} />
        </div>
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load the Attendance report. Please try again.</span>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div
          className={`overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity ${
            isFetching && !isLoading ? "opacity-60" : ""
          }`}
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Date</TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Student</TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Group</TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Park</TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Class</TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Status</TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} className="hover:bg-transparent">
                    {Array.from({ length: 7 }).map((__, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-24" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <CalendarCheck className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching attendance records" : "No attendance records yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : "Attendance records will appear here once sessions are taken."}
                        </p>
                      </div>
                      {hasActiveFilters && (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row._id}>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(row.date)}</TableCell>
                    <TableCell className="py-3">
                      <p className="text-sm font-medium leading-tight">{row.studentName}</p>
                      <p className="text-xs text-muted-foreground">s/o {row.studentFatherName}</p>
                    </TableCell>
                    <TableCell className="text-sm">{row.group}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{row.park}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{row.class}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                      {row.remarks || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {pagination && pagination.total > 0 && (
        <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Showing <span className="font-medium text-foreground">{(pagination.page - 1) * pagination.limit + 1}</span>
            {"–"}
            <span className="font-medium text-foreground">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{" "}
            of <span className="font-medium text-foreground">{pagination.total}</span>
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={pagination.page <= 1 || isFetching}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
            >
              <ChevronLeft className="size-4" />
              <span className="sr-only">Previous page</span>
            </Button>
            <span className="px-2 text-xs text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={pagination.page >= pagination.totalPages || isFetching}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="size-4" />
              <span className="sr-only">Next page</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
