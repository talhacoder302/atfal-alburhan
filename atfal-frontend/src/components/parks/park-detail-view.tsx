"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity as ActivityIcon,
  ArrowLeft,
  Baby,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderKanban,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Trash2,
  Trees,
  UserMinus,
  Users as UsersIcon,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateRangeFilter } from "@/components/analytics/date-range-filter";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { ActivityFormDialog } from "@/components/activities/activity-form-dialog";
import { ClassFormDialog } from "@/components/classes/class-form-dialog";
import { ClassViewDialog } from "@/components/classes/class-view-dialog";
import { DeleteGroupDialog } from "@/components/groups/delete-group-dialog";
import { GroupFormDialog } from "@/components/groups/group-form-dialog";
import { ParkFormDialog } from "@/components/parks/park-form-dialog";
import { StatusIndicator } from "@/components/users/status-indicator";
import { useCurrentUser } from "@/hooks/use-auth";
import { useActivitiesList } from "@/hooks/use-activities";
import { useParkAnalytics } from "@/hooks/use-analytics";
import { useClassesList, useSetClassStatus } from "@/hooks/use-classes";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGroupsList, useSetGroupStatus } from "@/hooks/use-groups";
import { usePark, useSetParkStatus } from "@/hooks/use-parks";
import { ApiError } from "@/lib/api-client";
import { formatTime } from "@/lib/utils";
import type { ActivitiesStatusFilter } from "@/types/activity";
import type { AnalyticsDateRangeParams } from "@/types/analytics";
import type { Class, ClassesStatusFilter } from "@/types/class";
import type { Group, GroupsStatusFilter } from "@/types/group";

const PAGE_SIZE = 10;
const CLASSES_PAGE_SIZE = 5;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ParkDetailView({ parkId }: { parkId: string }) {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  useEffect(() => {
    if (!isLoadingCurrentUser && currentUser && currentUser.role !== "SUPER_ADMIN") {
      router.replace("/dashboard");
    }
  }, [isLoadingCurrentUser, currentUser, router]);

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const { data: parkData, isLoading: isLoadingPark, isError: isParkError } = usePark(
    isSuperAdmin ? parkId : undefined
  );
  const setParkStatusMutation = useSetParkStatus();
  const [editingPark, setEditingPark] = useState(false);

  const [attendanceRange, setAttendanceRange] = useState<AnalyticsDateRangeParams>({});
  const { data: parkAnalytics, isLoading: isLoadingAnalytics } = useParkAnalytics(
    isSuperAdmin ? parkId : undefined,
    attendanceRange
  );

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<GroupsStatusFilter>("all");
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data: groupsData, isLoading, isFetching, isError, refetch } = useGroupsList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: statusFilter,
    park: parkId,
    sortBy: "name",
    sortOrder: "asc",
  });

  const setGroupStatusMutation = useSetGroupStatus();

  const [groupFormDialog, setGroupFormDialog] = useState<{ open: boolean; group: Group | null }>({
    open: false,
    group: null,
  });
  const [deletingGroup, setDeletingGroup] = useState<Group | null>(null);

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setPage(1);
  };

  const handleTogglePark = () => {
    if (!parkData) return;
    const nextActive = !parkData.park.isActive;
    setParkStatusMutation.mutate(
      { id: parkId, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Park ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: (error) => {
          const message =
            error instanceof ApiError ? error.errors?.join(" ") || error.message : "Something went wrong.";
          toast.error(message);
        },
      }
    );
  };

  const handleToggleGroup = (group: Group) => {
    const nextActive = !group.isActive;
    setGroupStatusMutation.mutate(
      { id: group._id, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Group ${nextActive ? "activated" : "deactivated"} successfully.`),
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

  const [classesPage, setClassesPage] = useState(1);
  const [classesSearchInput, setClassesSearchInput] = useState("");
  const [classesStatusFilter, setClassesStatusFilter] = useState<ClassesStatusFilter>("all");
  const debouncedClassesSearch = useDebouncedValue(classesSearchInput, 350);

  const {
    data: classesData,
    isLoading: isLoadingClasses,
    isFetching: isFetchingClasses,
  } = useClassesList({
    page: classesPage,
    limit: CLASSES_PAGE_SIZE,
    search: debouncedClassesSearch || undefined,
    status: classesStatusFilter,
    park: parkId,
    sortBy: "name",
    sortOrder: "asc",
  });
  const setClassStatusMutation = useSetClassStatus();

  const [classFormDialog, setClassFormDialog] = useState<{ open: boolean; classItem: Class | null }>({
    open: false,
    classItem: null,
  });
  const [viewingClass, setViewingClass] = useState<Class | null>(null);

  const hasActiveClassFilters = Boolean(debouncedClassesSearch) || classesStatusFilter !== "all";
  const clearClassFilters = () => {
    setClassesSearchInput("");
    setClassesStatusFilter("all");
    setClassesPage(1);
  };

  const handleToggleClassStatus = (classItem: Class) => {
    const nextActive = !classItem.isActive;
    setClassStatusMutation.mutate(
      { id: classItem._id, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Class ${nextActive ? "activated" : "deactivated"} successfully.`),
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

  const [activitiesPage, setActivitiesPage] = useState(1);
  const [activitiesSearchInput, setActivitiesSearchInput] = useState("");
  const [activitiesStatusFilter, setActivitiesStatusFilter] = useState<ActivitiesStatusFilter>("all");
  const debouncedActivitiesSearch = useDebouncedValue(activitiesSearchInput, 350);

  const {
    data: activitiesData,
    isLoading: isLoadingActivities,
    isFetching: isFetchingActivities,
  } = useActivitiesList({
    page: activitiesPage,
    limit: CLASSES_PAGE_SIZE,
    search: debouncedActivitiesSearch || undefined,
    status: activitiesStatusFilter,
    park: parkId,
    sortBy: "date",
    sortOrder: "desc",
  });

  const [activityFormDialog, setActivityFormDialog] = useState(false);

  const hasActiveActivityFilters = Boolean(debouncedActivitiesSearch) || activitiesStatusFilter !== "all";
  const clearActivityFilters = () => {
    setActivitiesSearchInput("");
    setActivitiesStatusFilter("all");
    setActivitiesPage(1);
  };

  if (!isSuperAdmin) {
    return null;
  }

  if (isLoadingPark) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isParkError || !parkData) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/cities" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Cities
        </Link>
        <Alert variant="destructive">
          <AlertDescription>Park not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const park = parkData.park;
  const groups = groupsData?.groups ?? [];
  const pagination = groupsData?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/cities/${park.city._id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to {park.city.name}
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Trees className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{park.name}</h1>
              <StatusIndicator active={park.isActive} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {park.city.name} · {park.groupsCount} {park.groupsCount === 1 ? "group" : "groups"} ·{" "}
              {park.activeGroupsCount} active
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditingPark(true)}>
            <Pencil className="size-3.5" />
            Edit park
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={setParkStatusMutation.isPending}
            onClick={handleTogglePark}
          >
            {park.isActive ? <ShieldOff className="size-3.5" /> : <ShieldCheckIcon className="size-3.5" />}
            {park.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Attendance</CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Across every group and class in {park.name}.
              </p>
            </div>
            <DateRangeFilter onChange={setAttendanceRange} />
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingAnalytics || !parkAnalytics ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[74px] rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard label="Total groups" value={parkAnalytics.totalGroups} icon={FolderKanban} />
              <StatCard label="Active Atfal" value={parkAnalytics.totalActiveAtfal} icon={Baby} />
              <StatCard label="Total classes" value={parkAnalytics.totalClasses} icon={CalendarDays} />
              <StatCard
                label="Attendance %"
                value={`${parkAnalytics.summary.percentage}%`}
                hint={`${parkAnalytics.summary.totalSessions} sessions`}
                icon={CalendarCheck}
              />
              <StatCard label="Present" value={parkAnalytics.summary.present} icon={CheckCircle2} />
              <StatCard label="Absent" value={parkAnalytics.summary.absent} icon={XCircle} />
              <StatCard label="Leave" value={parkAnalytics.summary.leave} icon={UserMinus} />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Groups</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Groups that belong to {park.name}.</p>
        </div>
        <Button
          onClick={() => setGroupFormDialog({ open: true, group: null })}
          className="shadow-sm"
        >
          <Plus className="size-4" />
          Add group
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border bg-card p-1.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search groups by name"
            className="border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as GroupsStatusFilter);
            setPage(1);
          }}
        >
          <SelectTrigger
            id="group-status-filter"
            className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-36"
          >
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

        {hasActiveFilters && (
          <>
            <Separator orientation="vertical" className="hidden h-6 sm:block" />
            <Button variant="ghost" size="sm" onClick={clearFilters} className="justify-start sm:justify-center">
              <X className="size-3.5" />
              Clear
            </Button>
          </>
        )}

        {pagination && (
          <span className="hidden shrink-0 px-2 text-xs text-muted-foreground sm:ml-auto sm:inline">
            {pagination.total} {pagination.total === 1 ? "group" : "groups"}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load groups. Please try again.</span>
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
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Name
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Created
                </TableHead>
                <TableHead className="h-10 w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i} className="hover:bg-transparent">
                    <TableCell className="py-3.5">
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-9 shrink-0 rounded-full" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-48" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="ml-auto size-7 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))
              ) : groups.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <FolderKanban className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching groups" : "No groups yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : `Get started by adding the first group in ${park.name}.`}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setGroupFormDialog({ open: true, group: null })}>
                          <Plus className="size-4" />
                          Add group
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                groups.map((group) => (
                  <TableRow key={group._id} className="group">
                    <TableCell className="py-3">
                      <Link
                        href={`/dashboard/cities/${park.city._id}/parks/${parkId}/groups/${group._id}`}
                        className="flex items-center gap-3 hover:opacity-80"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                          <FolderKanban className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium leading-tight">{group.name}</p>
                          {group.description && (
                            <p className="truncate text-xs text-muted-foreground">{group.description}</p>
                          )}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusIndicator active={group.isActive} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(group.createdAt)}
                    </TableCell>
                    <TableCell>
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
                          <DropdownMenuItem
                            render={
                              <Link
                                href={`/dashboard/cities/${park.city._id}/parks/${parkId}/groups/${group._id}`}
                              />
                            }
                          >
                            <Eye className="size-4" />
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setGroupFormDialog({ open: true, group })}>
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={setGroupStatusMutation.isPending}
                            onClick={() => handleToggleGroup(group)}
                          >
                            {group.isActive ? (
                              <ShieldOff className="size-4" />
                            ) : (
                              <ShieldCheckIcon className="size-4" />
                            )}
                            {group.isActive ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onClick={() => setDeletingGroup(group)}>
                            <Trash2 className="size-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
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

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Classes{" "}
              {classesData && (
                <span className="font-normal text-muted-foreground">
                  ({classesData.pagination.total})
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Recurring classes available to every group in {park.name}.
            </p>
          </div>
          <Button size="sm" onClick={() => setClassFormDialog({ open: true, classItem: null })}>
            <Plus className="size-4" />
            Add class
          </Button>
        </div>

        <div className="mt-4 flex flex-col gap-2 rounded-lg border bg-muted/20 p-1.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by class name"
              className="h-8 border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
              value={classesSearchInput}
              onChange={(e) => {
                setClassesSearchInput(e.target.value);
                setClassesPage(1);
              }}
            />
          </div>
          <Separator orientation="vertical" className="hidden h-6 sm:block" />
          <Select
            value={classesStatusFilter}
            onValueChange={(value) => {
              setClassesStatusFilter(value as ClassesStatusFilter);
              setClassesPage(1);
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
          {hasActiveClassFilters && (
            <>
              <Separator orientation="vertical" className="hidden h-6 sm:block" />
              <Button variant="ghost" size="sm" className="h-8" onClick={clearClassFilters}>
                <X className="size-3.5" />
                Clear
              </Button>
            </>
          )}
        </div>

        <div
          className={`mt-3 overflow-hidden rounded-lg border transition-opacity ${
            isFetchingClasses && !isLoadingClasses ? "opacity-60" : ""
          }`}
        >
          {isLoadingClasses ? (
            <div className="divide-y">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 p-3">
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : (classesData?.classes.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <CalendarDays className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {hasActiveClassFilters ? "No matching classes." : "No classes in this park yet."}
              </p>
              {hasActiveClassFilters && (
                <Button variant="outline" size="sm" onClick={clearClassFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {classesData!.classes.map((classItem) => (
                <div key={classItem._id} className="group flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <CalendarDays className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-tight">{classItem.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatTime(classItem.startTime)}–{formatTime(classItem.endTime)} ·{" "}
                        {classItem.datesCount ?? 0} {classItem.datesCount === 1 ? "date" : "dates"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusIndicator active={classItem.isActive} className="hidden sm:inline-flex" />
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
                        <DropdownMenuItem onClick={() => setViewingClass(classItem)}>
                          <Eye className="size-4" />
                          View details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setClassFormDialog({ open: true, classItem })}
                        >
                          <Pencil className="size-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={setClassStatusMutation.isPending}
                          onClick={() => handleToggleClassStatus(classItem)}
                        >
                          {classItem.isActive ? (
                            <ShieldOff className="size-4" />
                          ) : (
                            <ShieldCheckIcon className="size-4" />
                          )}
                          {classItem.isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {classesData && classesData.pagination.total > 0 && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {(classesData.pagination.page - 1) * classesData.pagination.limit + 1}–
              {Math.min(classesData.pagination.page * classesData.pagination.limit, classesData.pagination.total)}{" "}
              of {classesData.pagination.total}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={classesData.pagination.page <= 1 || isFetchingClasses}
                onClick={() => setClassesPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft className="size-4" />
                <span className="sr-only">Previous page</span>
              </Button>
              <span className="px-1">
                Page {classesData.pagination.page} of {classesData.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={classesData.pagination.page >= classesData.pagination.totalPages || isFetchingClasses}
                onClick={() => setClassesPage((p) => p + 1)}
              >
                <ChevronRight className="size-4" />
                <span className="sr-only">Next page</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Activities{" "}
              {activitiesData && (
                <span className="font-normal text-muted-foreground">
                  ({activitiesData.pagination.total})
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              One-off activities and events held in {park.name}.
            </p>
          </div>
          <Button size="sm" onClick={() => setActivityFormDialog(true)}>
            <Plus className="size-4" />
            Add activity
          </Button>
        </div>

        <div className="mt-4 flex flex-col gap-2 rounded-lg border bg-muted/20 p-1.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by activity name"
              className="h-8 border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
              value={activitiesSearchInput}
              onChange={(e) => {
                setActivitiesSearchInput(e.target.value);
                setActivitiesPage(1);
              }}
            />
          </div>
          <Separator orientation="vertical" className="hidden h-6 sm:block" />
          <Select
            value={activitiesStatusFilter}
            onValueChange={(value) => {
              setActivitiesStatusFilter((value as ActivitiesStatusFilter) ?? "all");
              setActivitiesPage(1);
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
          {hasActiveActivityFilters && (
            <>
              <Separator orientation="vertical" className="hidden h-6 sm:block" />
              <Button variant="ghost" size="sm" className="h-8" onClick={clearActivityFilters}>
                <X className="size-3.5" />
                Clear
              </Button>
            </>
          )}
        </div>

        <div
          className={`mt-3 overflow-hidden rounded-lg border transition-opacity ${
            isFetchingActivities && !isLoadingActivities ? "opacity-60" : ""
          }`}
        >
          {isLoadingActivities ? (
            <div className="divide-y">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 p-3">
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : (activitiesData?.activities.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <ActivityIcon className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {hasActiveActivityFilters ? "No matching activities." : "No activities in this park yet."}
              </p>
              {hasActiveActivityFilters && (
                <Button variant="outline" size="sm" onClick={clearActivityFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {activitiesData!.activities.map((activityItem) => (
                <Link
                  key={activityItem._id}
                  href={`/dashboard/activities/${activityItem._id}`}
                  className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <ActivityIcon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-tight">{activityItem.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDate(activityItem.date)} · {activityItem.participantCount ?? 0}{" "}
                        {activityItem.participantCount === 1 ? "participant" : "participants"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:inline-flex">
                      <UsersIcon className="size-3.5" />
                      {activityItem.participantCount ?? 0}
                    </span>
                    <StatusIndicator active={activityItem.isActive} className="hidden sm:inline-flex" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {activitiesData && activitiesData.pagination.total > 0 && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {(activitiesData.pagination.page - 1) * activitiesData.pagination.limit + 1}–
              {Math.min(activitiesData.pagination.page * activitiesData.pagination.limit, activitiesData.pagination.total)}{" "}
              of {activitiesData.pagination.total}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={activitiesData.pagination.page <= 1 || isFetchingActivities}
                onClick={() => setActivitiesPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft className="size-4" />
                <span className="sr-only">Previous page</span>
              </Button>
              <span className="px-1">
                Page {activitiesData.pagination.page} of {activitiesData.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={activitiesData.pagination.page >= activitiesData.pagination.totalPages || isFetchingActivities}
                onClick={() => setActivitiesPage((p) => p + 1)}
              >
                <ChevronRight className="size-4" />
                <span className="sr-only">Next page</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      <ParkFormDialog open={editingPark} onOpenChange={setEditingPark} park={park} />
      <GroupFormDialog
        open={groupFormDialog.open}
        onOpenChange={(open) => setGroupFormDialog((prev) => ({ ...prev, open }))}
        group={groupFormDialog.group}
        parkId={parkId}
      />
      <DeleteGroupDialog group={deletingGroup} onOpenChange={(open) => !open && setDeletingGroup(null)} />

      <ClassFormDialog
        open={classFormDialog.open}
        onOpenChange={(open) => setClassFormDialog((prev) => ({ ...prev, open }))}
        classItem={classFormDialog.classItem}
        parkId={parkId}
      />
      <ClassViewDialog classItem={viewingClass} onOpenChange={(open) => !open && setViewingClass(null)} />

      <ActivityFormDialog open={activityFormDialog} onOpenChange={setActivityFormDialog} parkId={parkId} />
    </div>
  );
}
