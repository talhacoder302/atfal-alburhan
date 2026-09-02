"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Baby,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderKanban,
  Loader2,
  MoreHorizontal,
  Move,
  Pencil,
  Plus,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Trash2,
  UserMinus,
  UserPlus,
  Users as UsersIcon,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DateRangeFilter } from "@/components/analytics/date-range-filter";
import { AttendanceTrendChart } from "@/components/analytics/attendance-charts";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GroupFormDialog } from "@/components/groups/group-form-dialog";
import { UserPickerDialog } from "@/components/groups/user-picker-dialog";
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
import { ChangeGroupDialog } from "@/components/students/change-group-dialog";
import { StudentFormDialog } from "@/components/students/student-form-dialog";
import { StudentPickerDialog } from "@/components/students/student-picker-dialog";
import { StudentViewDialog } from "@/components/students/student-view-dialog";
import { StatusIndicator } from "@/components/users/status-indicator";
import { UserAvatar } from "@/components/users/user-avatar";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { useGroupAnalytics } from "@/hooks/use-analytics";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import {
  useAssignMuawin,
  useAssignMurabbi,
  useGroup,
  useRemoveMuawin,
  useRemoveMurabbi,
  useSetGroupStatus,
} from "@/hooks/use-groups";
import {
  useDeleteStudent,
  useMoveStudent,
  useSetStudentStatus,
  useStudentsList,
} from "@/hooks/use-students";
import { ApiError } from "@/lib/api-client";
import { PERMISSIONS } from "@/lib/permissions";
import { getInitials } from "@/lib/utils";
import type { User } from "@/types/auth";
import type { AnalyticsDateRangeParams } from "@/types/analytics";
import type { Student, StudentsStatusFilter } from "@/types/student";

const STUDENTS_PAGE_SIZE = 5;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function GroupDetailView({ groupId }: { groupId: string }) {
  const hasAccess = usePermission(PERMISSIONS.GROUPS_READ);

  const { data: groupData, isLoading: isLoadingGroup, isError: isGroupError } = useGroup(
    hasAccess ? groupId : undefined
  );
  const setGroupStatusMutation = useSetGroupStatus();
  const [editingGroup, setEditingGroup] = useState(false);

  const assignMurabbiMutation = useAssignMurabbi();
  const removeMurabbiMutation = useRemoveMurabbi();
  const assignMuawinMutation = useAssignMuawin();
  const removeMuawinMutation = useRemoveMuawin();

  const [murabbiPickerOpen, setMurabbiPickerOpen] = useState(false);
  const [muawinPickerOpen, setMuawinPickerOpen] = useState(false);
  const [removingMurabbi, setRemovingMurabbi] = useState(false);
  const [removingMuawin, setRemovingMuawin] = useState<User | null>(null);

  const [attendanceRange, setAttendanceRange] = useState<AnalyticsDateRangeParams>({});
  const { data: groupAnalytics, isLoading: isLoadingAnalytics } = useGroupAnalytics(
    hasAccess ? groupId : undefined,
    attendanceRange
  );

  const [studentsPage, setStudentsPage] = useState(1);
  const [studentsSearchInput, setStudentsSearchInput] = useState("");
  const [studentsStatusFilter, setStudentsStatusFilter] = useState<StudentsStatusFilter>("all");
  const debouncedStudentsSearch = useDebouncedValue(studentsSearchInput, 350);

  const {
    data: studentsData,
    isLoading: isLoadingStudents,
    isFetching: isFetchingStudents,
  } = useStudentsList({
    page: studentsPage,
    limit: STUDENTS_PAGE_SIZE,
    search: debouncedStudentsSearch || undefined,
    status: studentsStatusFilter,
    group: groupId,
    sortBy: "name",
    sortOrder: "asc",
  });
  const setStudentStatusMutation = useSetStudentStatus();
  const moveStudentMutation = useMoveStudent();
  const deleteStudentMutation = useDeleteStudent();

  const [studentFormDialog, setStudentFormDialog] = useState<{ open: boolean; student: Student | null }>({
    open: false,
    student: null,
  });
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [movingStudent, setMovingStudent] = useState<Student | null>(null);
  const [assignStudentOpen, setAssignStudentOpen] = useState(false);
  const [removingStudent, setRemovingStudent] = useState<Student | null>(null);

  const hasActiveStudentFilters = Boolean(debouncedStudentsSearch) || studentsStatusFilter !== "all";
  const clearStudentFilters = () => {
    setStudentsSearchInput("");
    setStudentsStatusFilter("all");
    setStudentsPage(1);
  };

  const handleToggleStudentStatus = (student: Student) => {
    const nextActive = !student.isActive;
    setStudentStatusMutation.mutate(
      { id: student._id, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Student ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: showApiError,
      }
    );
  };

  const handleAssignStudent = (student: Student) => {
    moveStudentMutation.mutate(
      { id: student._id, group: groupId },
      {
        onSuccess: () => {
          toast.success(`${student.name} assigned to this group.`);
          setAssignStudentOpen(false);
        },
        onError: showApiError,
      }
    );
  };

  const handleRemoveStudent = () => {
    if (!removingStudent) return;
    deleteStudentMutation.mutate(removingStudent._id, {
      onSuccess: () => {
        toast.success(`${removingStudent.name} removed from this group.`);
        setRemovingStudent(null);
      },
      onError: (error) => {
        showApiError(error);
        setRemovingStudent(null);
      },
    });
  };

  const showApiError = (error: unknown) => {
    const message =
      error instanceof ApiError
        ? error.errors?.length
          ? error.errors.join(" ")
          : error.message
        : "Something went wrong. Please try again.";
    toast.error(message);
  };

  const handleToggleGroup = () => {
    if (!groupData) return;
    const nextActive = !groupData.group.isActive;
    setGroupStatusMutation.mutate(
      { id: groupId, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Group ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: showApiError,
      }
    );
  };

  const handleAssignMurabbi = (user: User) => {
    assignMurabbiMutation.mutate(
      { groupId, userId: user._id },
      {
        onSuccess: () => {
          toast.success(`${user.name} assigned as Murabbi.`);
          setMurabbiPickerOpen(false);
        },
        onError: showApiError,
      }
    );
  };

  const handleRemoveMurabbi = () => {
    removeMurabbiMutation.mutate(groupId, {
      onSuccess: () => {
        toast.success("Murabbi removed successfully.");
        setRemovingMurabbi(false);
      },
      onError: (error) => {
        showApiError(error);
        setRemovingMurabbi(false);
      },
    });
  };

  const handleAssignMuawin = (user: User) => {
    assignMuawinMutation.mutate(
      { groupId, userId: user._id },
      {
        onSuccess: () => {
          toast.success(`${user.name} assigned as Muawin.`);
          setMuawinPickerOpen(false);
        },
        onError: showApiError,
      }
    );
  };

  const handleRemoveMuawin = () => {
    if (!removingMuawin) return;
    removeMuawinMutation.mutate(
      { groupId, userId: removingMuawin._id },
      {
        onSuccess: () => {
          toast.success("Muawin removed successfully.");
          setRemovingMuawin(null);
        },
        onError: (error) => {
          showApiError(error);
          setRemovingMuawin(null);
        },
      }
    );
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

  if (isLoadingGroup) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isGroupError || !groupData) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/cities" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Cities
        </Link>
        <Alert variant="destructive">
          <AlertDescription>Group not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const group = groupData.group;
  const murabbi = group.murabbi ?? null;
  const muawins = group.muawins ?? [];
  const parkId = group.park?._id;

  return (
    <div className="space-y-6">
      <div>
        {parkId ? (
          <Link
            href={`/dashboard/cities/${group.park?.city?._id}/parks/${parkId}`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to {group.park?.name}
          </Link>
        ) : (
          <Link
            href="/dashboard/parks"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to Parks
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <FolderKanban className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{group.name}</h1>
              <StatusIndicator active={group.isActive} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {group.park?.name ?? "No park"}
              {group.description ? ` · ${group.description}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditingGroup(true)}>
            <Pencil className="size-3.5" />
            Edit group
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={setGroupStatusMutation.isPending}
            onClick={handleToggleGroup}
          >
            {group.isActive ? <ShieldOff className="size-3.5" /> : <ShieldCheckIcon className="size-3.5" />}
            {group.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Murabbi</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">The mentor leading this group.</p>
          </div>
          {!murabbi && (
            <Button size="sm" onClick={() => setMurabbiPickerOpen(true)}>
              <UserPlus className="size-4" />
              Assign Murabbi
            </Button>
          )}
        </div>

        {murabbi ? (
          <div className="mt-4 flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar name={murabbi.name} role={murabbi.role} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium leading-tight">{murabbi.name}</p>
                <p className="truncate text-xs text-muted-foreground">{murabbi.email}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" onClick={() => setMurabbiPickerOpen(true)}>
                Change
              </Button>
              <Button variant="outline" size="sm" onClick={() => setRemovingMurabbi(true)}>
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
            <UsersIcon className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No Murabbi assigned yet.</p>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Muawin</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {murabbi ? `Supporting ${murabbi.name}.` : "Assign a Murabbi first to add Muawin."}
            </p>
          </div>
          <Button size="sm" disabled={!murabbi} onClick={() => setMuawinPickerOpen(true)}>
            <UserPlus className="size-4" />
            Assign Muawin
          </Button>
        </div>

        {murabbi && muawins.length === 0 && (
          <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
            <UsersIcon className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No Muawin assigned yet.</p>
          </div>
        )}

        {muawins.length > 0 && (
          <div className="mt-4 space-y-2">
            {muawins.map((m) => (
              <div
                key={m._id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar name={m.name} role={m.role} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium leading-tight">{m.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setRemovingMuawin(m)}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Attendance</CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Based on this group&apos;s recorded attendance history.
              </p>
            </div>
            <DateRangeFilter onChange={setAttendanceRange} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingAnalytics || !groupAnalytics ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-[74px] rounded-xl" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard label="Total Atfal" value={groupAnalytics.totalAtfal} icon={Baby} />
                <StatCard
                  label="Attendance %"
                  value={`${groupAnalytics.summary.percentage}%`}
                  hint={`${groupAnalytics.summary.totalSessions} sessions`}
                  icon={CalendarCheck}
                />
                <StatCard label="Present" value={groupAnalytics.summary.present} icon={CheckCircle2} />
                <StatCard label="Absent" value={groupAnalytics.summary.absent} icon={XCircle} />
                <StatCard label="Leave" value={groupAnalytics.summary.leave} icon={UserMinus} />
              </div>
              <AttendanceTrendChart data={groupAnalytics.trend} />
            </>
          )}
        </CardContent>
      </Card>

      <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Atfal{" "}
              {studentsData && (
                <span className="font-normal text-muted-foreground">
                  ({studentsData.pagination.total})
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Students registered in this group.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setAssignStudentOpen(true)}>
              <UserPlus className="size-4" />
              Assign Atfal
            </Button>
            <Button size="sm" onClick={() => setStudentFormDialog({ open: true, student: null })}>
              <Plus className="size-4" />
              Add student
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 rounded-lg border bg-muted/20 p-1.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name or father's name"
              className="h-8 border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
              value={studentsSearchInput}
              onChange={(e) => {
                setStudentsSearchInput(e.target.value);
                setStudentsPage(1);
              }}
            />
          </div>
          <Separator orientation="vertical" className="hidden h-6 sm:block" />
          <Select
            value={studentsStatusFilter}
            onValueChange={(value) => {
              setStudentsStatusFilter(value as StudentsStatusFilter);
              setStudentsPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-32">
              <SelectValue placeholder="All statuses">
                {(value: string | null) =>
                  value === "active" ? "Active" : value === "inactive" ? "Inactive" : "All statuses"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          {hasActiveStudentFilters && (
            <>
              <Separator orientation="vertical" className="hidden h-6 sm:block" />
              <Button variant="ghost" size="sm" className="h-8" onClick={clearStudentFilters}>
                <X className="size-3.5" />
                Clear
              </Button>
            </>
          )}
        </div>

        <div
          className={`mt-3 overflow-hidden rounded-lg border transition-opacity ${
            isFetchingStudents && !isLoadingStudents ? "opacity-60" : ""
          }`}
        >
          {isLoadingStudents ? (
            <div className="divide-y">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 p-3">
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : (studentsData?.students.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <Baby className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {hasActiveStudentFilters ? "No matching students." : "No students in this group yet."}
              </p>
              {hasActiveStudentFilters && (
                <Button variant="outline" size="sm" onClick={clearStudentFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {studentsData!.students.map((student) => (
                <div
                  key={student._id}
                  className="group flex items-center justify-between gap-3 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-muted font-medium text-muted-foreground">
                        {getInitials(student.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-tight">{student.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        s/o {student.fatherName} · {formatDate(student.dateOfBirth)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusIndicator active={student.isActive} className="hidden sm:inline-flex" />
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 data-popup-open:opacity-100"
                          />
                        }
                      >
                        <MoreHorizontal className="size-4" />
                        <span className="sr-only">Open menu</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setViewingStudent(student)}>
                          <Eye className="size-4" />
                          View details
                        </DropdownMenuItem>
                        <DropdownMenuItem render={<Link href={`/dashboard/atfal/${student._id}`} />}>
                          <CalendarCheck className="size-4" />
                          View attendance
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setStudentFormDialog({ open: true, student })}
                        >
                          <Pencil className="size-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setMovingStudent(student)}>
                          <Move className="size-4" />
                          Move to another group
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={setStudentStatusMutation.isPending}
                          onClick={() => handleToggleStudentStatus(student)}
                        >
                          {student.isActive ? (
                            <ShieldOff className="size-4" />
                          ) : (
                            <ShieldCheckIcon className="size-4" />
                          )}
                          {student.isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setRemovingStudent(student)}
                        >
                          <Trash2 className="size-4" />
                          Remove from group
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {studentsData && studentsData.pagination.total > 0 && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {(studentsData.pagination.page - 1) * studentsData.pagination.limit + 1}–
              {Math.min(studentsData.pagination.page * studentsData.pagination.limit, studentsData.pagination.total)}{" "}
              of {studentsData.pagination.total}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={studentsData.pagination.page <= 1 || isFetchingStudents}
                onClick={() => setStudentsPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft className="size-4" />
                <span className="sr-only">Previous page</span>
              </Button>
              <span className="px-1">
                Page {studentsData.pagination.page} of {studentsData.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={studentsData.pagination.page >= studentsData.pagination.totalPages || isFetchingStudents}
                onClick={() => setStudentsPage((p) => p + 1)}
              >
                <ChevronRight className="size-4" />
                <span className="sr-only">Next page</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      <GroupFormDialog
        open={editingGroup}
        onOpenChange={setEditingGroup}
        group={group}
        parkId={parkId ?? ""}
      />

      <UserPickerDialog
        open={murabbiPickerOpen}
        onOpenChange={setMurabbiPickerOpen}
        role="MURABBI"
        title={murabbi ? "Change Murabbi" : "Assign Murabbi"}
        description="Select an active user with the Murabbi role to lead this group."
        excludeUserIds={murabbi ? [murabbi._id] : []}
        isAssigning={assignMurabbiMutation.isPending}
        onSelect={handleAssignMurabbi}
      />

      <UserPickerDialog
        open={muawinPickerOpen}
        onOpenChange={setMuawinPickerOpen}
        role="MUAWIN"
        title="Assign Muawin"
        description={murabbi ? `Select an active user to support ${murabbi.name}.` : "Select an active user."}
        excludeUserIds={muawins.map((m) => m._id)}
        isAssigning={assignMuawinMutation.isPending}
        onSelect={handleAssignMuawin}
      />

      <ConfirmDialog
        open={removingMurabbi}
        onOpenChange={setRemovingMurabbi}
        title={`Remove ${murabbi?.name}?`}
        description="This group will have no Murabbi until you assign a new one. Their current Muawin team will no longer show under this group."
        confirmLabel="Remove"
        icon={UserMinus}
        isPending={removeMurabbiMutation.isPending}
        onConfirm={handleRemoveMurabbi}
      />

      <ConfirmDialog
        open={!!removingMuawin}
        onOpenChange={(open) => !open && setRemovingMuawin(null)}
        title={`Remove ${removingMuawin?.name}?`}
        description="They will no longer be listed as Muawin for this group's Murabbi."
        confirmLabel="Remove"
        icon={UserMinus}
        isPending={removeMuawinMutation.isPending}
        onConfirm={handleRemoveMuawin}
      />

      <StudentFormDialog
        open={studentFormDialog.open}
        onOpenChange={(open) => setStudentFormDialog((prev) => ({ ...prev, open }))}
        student={studentFormDialog.student}
        groupId={groupId}
      />
      <StudentViewDialog student={viewingStudent} onOpenChange={(open) => !open && setViewingStudent(null)} />
      <ChangeGroupDialog student={movingStudent} onOpenChange={(open) => !open && setMovingStudent(null)} />
      <StudentPickerDialog
        open={assignStudentOpen}
        onOpenChange={setAssignStudentOpen}
        excludeGroupId={groupId}
        groupName={group.name}
        isAssigning={moveStudentMutation.isPending}
        onSelect={handleAssignStudent}
      />
      <ConfirmDialog
        open={!!removingStudent}
        onOpenChange={(open) => !open && setRemovingStudent(null)}
        title={`Remove ${removingStudent?.name}?`}
        description="They will be removed from this group entirely. This action cannot be undone."
        confirmLabel="Remove"
        icon={Trash2}
        isPending={deleteStudentMutation.isPending}
        onConfirm={handleRemoveStudent}
      />
    </div>
  );
}
