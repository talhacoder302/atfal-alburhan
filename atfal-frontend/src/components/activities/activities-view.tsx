"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Trash2,
  Trees,
  Users as UsersIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { StatusIndicator } from "@/components/users/status-indicator";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ActivityFormDialog } from "@/components/activities/activity-form-dialog";
import { useCurrentUser } from "@/hooks/use-auth";
import { useCitiesList } from "@/hooks/use-cities";
import { useActivitiesList, useDeleteActivity, useSetActivityStatus } from "@/hooks/use-activities";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useParksList } from "@/hooks/use-parks";
import { ApiError } from "@/lib/api-client";
import {
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_LABELS,
} from "@/types/activity";
import type { Activity, ActivitiesStatusFilter, ActivitiesWhenFilter, ActivityType } from "@/types/activity";

const PAGE_SIZE = 10;

const WHEN_OPTIONS: { value: ActivitiesWhenFilter; label: string }[] = [
  { value: "all", label: "All Activities" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
];

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ActivitiesView() {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [parkFilter, setParkFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<ActivityType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<ActivitiesStatusFilter>("all");
  const [whenFilter, setWhenFilter] = useState<ActivitiesWhenFilter>("all");

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  useEffect(() => {
    if (!isLoadingCurrentUser && currentUser && currentUser.role !== "SUPER_ADMIN") {
      router.replace("/dashboard");
    }
  }, [isLoadingCurrentUser, currentUser, router]);

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const { data: citiesData } = useCitiesList({ limit: 100, sortBy: "name", sortOrder: "asc" });
  const cities = citiesData?.cities ?? [];

  const { data: parksData } = useParksList({
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
    city: cityFilter !== "all" ? cityFilter : undefined,
  });
  const parks = parksData?.parks ?? [];

  const { data, isLoading, isFetching, isError, refetch } = useActivitiesList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    park: parkFilter !== "all" ? parkFilter : undefined,
    city: parkFilter === "all" && cityFilter !== "all" ? cityFilter : undefined,
    activityType: typeFilter,
    status: statusFilter,
    when: whenFilter,
    sortBy: "date",
    sortOrder: whenFilter === "past" ? "desc" : "asc",
  });

  const setStatusMutation = useSetActivityStatus();
  const deleteMutation = useDeleteActivity();

  const [formDialog, setFormDialog] = useState<{ open: boolean; activity: Activity | null }>({
    open: false,
    activity: null,
  });
  const [deletingActivity, setDeletingActivity] = useState<Activity | null>(null);

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    cityFilter !== "all" ||
    parkFilter !== "all" ||
    typeFilter !== "all" ||
    statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setCityFilter("all");
    setParkFilter("all");
    setTypeFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  const handleCityChange = (value: string | null) => {
    setCityFilter(value ?? "all");
    setParkFilter("all");
    setPage(1);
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

  const handleToggleStatus = (activity: Activity) => {
    const nextActive = !activity.isActive;
    setStatusMutation.mutate(
      { id: activity._id, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Activity ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: showApiError,
      }
    );
  };

  const handleDelete = () => {
    if (!deletingActivity) return;
    deleteMutation.mutate(deletingActivity._id, {
      onSuccess: () => {
        toast.success(`${deletingActivity.name} deleted successfully.`);
        setDeletingActivity(null);
      },
      onError: (error) => {
        showApiError(error);
        setDeletingActivity(null);
      },
    });
  };

  if (!isSuperAdmin) {
    return null;
  }

  const activities = data?.activities ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Activities</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            One-off activities and events across all parks.
          </p>
        </div>
        <Button onClick={() => setFormDialog({ open: true, activity: null })} className="shadow-sm">
          <Plus className="size-4" />
          Add activity
        </Button>
      </div>

      <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-1 shadow-sm">
        {WHEN_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              setWhenFilter(option.value);
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              whenFilter === option.value
                ? "bg-brand/10 text-brand"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 rounded-xl border bg-card p-1.5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by activity name"
            className="border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select value={cityFilter} onValueChange={handleCityChange}>
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-32">
            <SelectValue placeholder="All cities">
              {(value: string | null) => {
                const match = cities.find((c) => c._id === value);
                return match ? match.name : "All cities";
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All cities</SelectItem>
            {cities.map((c) => (
              <SelectItem key={c._id} value={c._id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={parkFilter}
          onValueChange={(value) => {
            setParkFilter(value ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-36">
            <SelectValue placeholder="All parks">
              {(value: string | null) => {
                const match = parks.find((p) => p._id === value);
                return match ? match.name : "All parks";
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All parks</SelectItem>
            {parks.map((p) => (
              <SelectItem key={p._id} value={p._id}>
                {cityFilter === "all" ? `${p.city.name} / ${p.name}` : p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={typeFilter}
          onValueChange={(value) => {
            setTypeFilter((value as ActivityType | "all") ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-32">
            <SelectValue placeholder="All types">
              {(value: string | null) =>
                value && value !== "all" ? ACTIVITY_TYPE_LABELS[value as ActivityType] : "All types"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {ACTIVITY_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {ACTIVITY_TYPE_LABELS[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter((value as ActivitiesStatusFilter) ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-32">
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
            {pagination.total} {pagination.total === 1 ? "activity" : "activities"}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load activities. Please try again.</span>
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
                  Park
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Date
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Participants
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
                <TableHead className="h-10 w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} className="hover:bg-transparent">
                    <TableCell className="py-3.5">
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-9 shrink-0 rounded-lg" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-12" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="ml-auto size-7 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))
              ) : activities.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <CalendarDays className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching activities" : "No activities yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : "Get started by adding your first activity."}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setFormDialog({ open: true, activity: null })}>
                          <Plus className="size-4" />
                          Add activity
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                activities.map((activity) => (
                  <TableRow key={activity._id} className="group">
                    <TableCell className="py-3">
                      <Link
                        href={`/dashboard/activities/${activity._id}`}
                        className="flex items-center gap-3 hover:opacity-80"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                          <CalendarDays className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium leading-tight">{activity.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {ACTIVITY_TYPE_LABELS[activity.activityType]}
                          </p>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm">
                        <Trees className="size-3.5 text-muted-foreground" />
                        {activity.park.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(activity.date)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <UsersIcon className="size-3.5" />
                        {activity.participantCount ?? 0}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusIndicator active={activity.isActive} />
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
                          <DropdownMenuItem onClick={() => setFormDialog({ open: true, activity })}>
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={setStatusMutation.isPending}
                            onClick={() => handleToggleStatus(activity)}
                          >
                            {activity.isActive ? (
                              <ShieldOff className="size-4" />
                            ) : (
                              <ShieldCheckIcon className="size-4" />
                            )}
                            {activity.isActive ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onClick={() => setDeletingActivity(activity)}>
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

      <ActivityFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        activity={formDialog.activity}
      />
      <ConfirmDialog
        open={!!deletingActivity}
        onOpenChange={(open) => !open && setDeletingActivity(null)}
        title={`Delete ${deletingActivity?.name}?`}
        description="This activity will be archived and hidden from all lists. This action cannot be undone."
        confirmLabel="Delete"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
