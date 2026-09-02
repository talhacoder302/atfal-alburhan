"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Save,
  Search,
  UserCheck,
  UserMinus,
  Users as UsersIcon,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCurrentUser } from "@/hooks/use-auth";
import { useAttendanceSession, useSaveAttendance } from "@/hooks/use-attendance";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError } from "@/lib/api-client";
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_LABELS,
  type AttendanceStatus,
} from "@/lib/attendance";
import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type Draft = Record<string, { status: AttendanceStatus; remarks: string }>;
type StatusFilter = "all" | AttendanceStatus;

function formatSessionDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

const STATUS_BUTTON_STYLES: Record<AttendanceStatus, string> = {
  PRESENT: "data-[active=true]:bg-success data-[active=true]:text-success-foreground data-[active=true]:border-success",
  ABSENT: "data-[active=true]:bg-destructive data-[active=true]:text-white data-[active=true]:border-destructive",
  LEAVE: "data-[active=true]:bg-warning data-[active=true]:text-warning-foreground data-[active=true]:border-warning",
};

export function AttendanceSessionView({ classDateId }: { classDateId: string }) {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const { data, isLoading, isError, refetch } = useAttendanceSession(
    isSuperAdmin ? classDateId : undefined
  );
  const saveMutation = useSaveAttendance();

  const [draft, setDraft] = useState<Draft>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searchInput, setSearchInput] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  // Re-seed the editable draft whenever a new session's data first arrives,
  // without doing it in an effect (adjust state during render, guarded by a
  // prev-value comparison, per this codebase's pattern).
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  if (data && initializedFor !== classDateId) {
    setInitializedFor(classDateId);
    const next: Draft = {};
    data.students.forEach((entry) => {
      next[entry.student._id] = { status: entry.status ?? "PRESENT", remarks: entry.remarks };
    });
    setDraft(next);
    setSelected(new Set());
  }

  const students = data?.students ?? [];

  const groups = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => map.set(s.student.group._id, s.student.group.name));
    return Array.from(map.entries()).map(([_id, name]) => ({ _id, name }));
  }, [students]);

  const visibleStudents = useMemo(() => {
    const search = debouncedSearch.trim().toLowerCase();
    return students.filter((entry) => {
      if (search && !entry.student.name.toLowerCase().includes(search)) return false;
      if (groupFilter !== "all" && entry.student.group._id !== groupFilter) return false;
      if (statusFilter !== "all") {
        const current = draft[entry.student._id]?.status;
        if (current !== statusFilter) return false;
      }
      return true;
    });
  }, [students, debouncedSearch, groupFilter, statusFilter, draft]);

  const hasActiveFilters = Boolean(debouncedSearch) || groupFilter !== "all" || statusFilter !== "all";
  const clearFilters = () => {
    setSearchInput("");
    setGroupFilter("all");
    setStatusFilter("all");
  };

  const draftSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    students.forEach((s) => {
      const status = draft[s.student._id]?.status;
      if (status === "PRESENT") present += 1;
      else if (status === "ABSENT") absent += 1;
      else if (status === "LEAVE") leave += 1;
    });
    const total = students.length;
    const percentage = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
    return { total, present, absent, leave, percentage };
  }, [students, draft]);

  const setStatusFor = (studentIds: string[], status: AttendanceStatus) => {
    setDraft((prev) => {
      const next = { ...prev };
      studentIds.forEach((id) => {
        next[id] = { status, remarks: next[id]?.remarks ?? "" };
      });
      return next;
    });
  };

  const setRemarksFor = (studentId: string, remarks: string) => {
    setDraft((prev) => ({
      ...prev,
      [studentId]: { status: prev[studentId]?.status ?? "PRESENT", remarks },
    }));
  };

  const toggleSelected = (studentId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const visibleIds = visibleStudents.map((s) => s.student._id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const toggleSelectAllVisible = () => {
    setSelected((prev) => {
      if (allVisibleSelected) {
        const next = new Set(prev);
        visibleIds.forEach((id) => next.delete(id));
        return next;
      }
      return new Set([...prev, ...visibleIds]);
    });
  };

  const handleSave = () => {
    if (!data) return;
    const records = data.students.map((entry) => ({
      student: entry.student._id,
      status: draft[entry.student._id]?.status ?? "PRESENT",
      remarks: draft[entry.student._id]?.remarks ?? "",
    }));
    saveMutation.mutate(
      { classDateId, payload: { records } },
      {
        onSuccess: () => toast.success("Attendance saved successfully."),
        onError: (error) => {
          const message =
            error instanceof ApiError
              ? error.errors?.length
                ? error.errors.join(" ")
                : error.message
              : "Something went wrong. Please try again.";
          toast.error(message);
        },
      }
    );
  };

  if (!isLoadingCurrentUser && !isSuperAdmin) {
    router.replace("/dashboard");
    return null;
  }

  if (isLoading || isLoadingCurrentUser) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/attendance" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Attendance
        </Link>
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Class session not found or failed to load.</span>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const classItem = data.class;

  return (
    <div className="space-y-5 pb-24">
      <div>
        <Link
          href={`/dashboard/attendance?park=${classItem.park?._id ?? ""}&class=${classItem._id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to sessions
        </Link>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
          <CalendarDays className="size-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{classItem.name}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {classItem.park?.name ?? "No park"}
            {classItem.park?.city?.name ? ` · ${classItem.park.city.name}` : ""} ·{" "}
            {formatSessionDate(data.classDate.date)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <SummaryCard label="Total Atfal" value={draftSummary.total} icon={UsersIcon} />
        <SummaryCard label="Present" value={draftSummary.present} icon={CheckCircle2} tone="success" />
        <SummaryCard label="Absent" value={draftSummary.absent} icon={XCircle} tone="destructive" />
        <SummaryCard label="Leave" value={draftSummary.leave} icon={UserMinus} tone="warning" />
        <SummaryCard label="Attendance %" value={`${draftSummary.percentage}%`} icon={UserCheck} />
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card p-1.5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by student name"
            className="border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <Separator orientation="vertical" className="hidden h-6 sm:block" />
        <Select value={groupFilter} onValueChange={(v) => setGroupFilter(v ?? "all")}>
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-40">
            <SelectValue placeholder="All groups">
              {(value: string | null) => {
                const match = groups.find((g) => g._id === value);
                return match ? match.name : "All groups";
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All groups</SelectItem>
            {groups.map((g) => (
              <SelectItem key={g._id} value={g._id}>
                {g.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Separator orientation="vertical" className="hidden h-6 sm:block" />
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter((v as StatusFilter) ?? "all")}>
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-36">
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
        {hasActiveFilters && (
          <>
            <Separator orientation="vertical" className="hidden h-6 sm:block" />
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="size-3.5" />
              Clear
            </Button>
          </>
        )}
        <span className="hidden shrink-0 px-2 text-xs text-muted-foreground sm:ml-auto sm:inline">
          {visibleStudents.length} of {students.length} shown
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card p-3 shadow-sm">
        <span className="text-xs font-medium text-muted-foreground">Bulk actions:</span>
        <Button variant="outline" size="sm" onClick={() => setStatusFor(visibleIds, "PRESENT")}>
          Mark all Present
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatusFor(visibleIds, "ABSENT")}>
          Mark all Absent
        </Button>
        <Separator orientation="vertical" className="h-6" />
        <span className="text-xs text-muted-foreground">{selected.size} selected</span>
        <Button
          variant="outline"
          size="sm"
          disabled={selected.size === 0}
          onClick={() => setStatusFor(Array.from(selected), "PRESENT")}
        >
          Selected → Present
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={selected.size === 0}
          onClick={() => setStatusFor(Array.from(selected), "ABSENT")}
        >
          Selected → Absent
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={selected.size === 0}
          onClick={() => setStatusFor(Array.from(selected), "LEAVE")}
        >
          Selected → Leave
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllVisible}
                  className="size-4 cursor-pointer accent-brand"
                  aria-label="Select all visible"
                />
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Student
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Group
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Status
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Remarks
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleStudents.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="h-56 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <UsersIcon className="size-6 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {hasActiveFilters ? "No matching students." : "No eligible Atfal for this Park yet."}
                    </p>
                    {hasActiveFilters && (
                      <Button variant="outline" size="sm" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              visibleStudents.map((entry) => {
                const id = entry.student._id;
                const current = draft[id]?.status ?? "PRESENT";
                return (
                  <TableRow key={id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selected.has(id)}
                        onChange={() => toggleSelected(id)}
                        className="size-4 cursor-pointer accent-brand"
                        aria-label={`Select ${entry.student.name}`}
                      />
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback className="bg-muted text-xs font-medium text-muted-foreground">
                            {getInitials(entry.student.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium leading-tight">{entry.student.name}</p>
                          <p className="truncate text-xs text-muted-foreground">s/o {entry.student.fatherName}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{entry.student.group.name}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {ATTENDANCE_STATUSES.map((status) => (
                          <button
                            key={status}
                            type="button"
                            data-active={current === status}
                            onClick={() => setStatusFor([id], status)}
                            className={cn(
                              "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                              STATUS_BUTTON_STYLES[status]
                            )}
                          >
                            {ATTENDANCE_STATUS_LABELS[status]}
                          </button>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        placeholder="Optional remarks"
                        className="h-8 text-sm"
                        value={draft[id]?.remarks ?? ""}
                        onChange={(e) => setRemarksFor(id, e.target.value)}
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 p-4 backdrop-blur supports-backdrop-filter:bg-background/80 sm:pl-[var(--sidebar-width,0px)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {draftSummary.present + draftSummary.absent + draftSummary.leave} of {draftSummary.total} marked
          </p>
          <Button onClick={handleSave} disabled={saveMutation.isPending || draftSummary.total === 0}>
            {saveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save Attendance
          </Button>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "success" | "destructive" | "warning";
}) {
  const toneClass =
    tone === "success"
      ? "bg-success/10 text-success"
      : tone === "destructive"
        ? "bg-destructive/10 text-destructive"
        : tone === "warning"
          ? "bg-warning/10 text-warning"
          : "bg-brand/10 text-brand";
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3.5 shadow-sm">
      <div className="flex items-center gap-2">
        <div className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", toneClass)}>
          <Icon className="size-3.5" />
        </div>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className="mt-2 text-xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
