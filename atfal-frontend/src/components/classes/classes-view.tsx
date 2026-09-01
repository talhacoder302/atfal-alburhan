"use client";

import { useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Trees,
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
import { ClassFormDialog } from "@/components/classes/class-form-dialog";
import { ClassViewDialog } from "@/components/classes/class-view-dialog";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { useClassesList, useSetClassStatus } from "@/hooks/use-classes";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import { ApiError } from "@/lib/api-client";
import { PERMISSIONS } from "@/lib/permissions";
import { formatTime } from "@/lib/utils";
import type { Class, ClassesStatusFilter } from "@/types/class";

const PAGE_SIZE = 10;

export function ClassesView() {
  const hasAccess = usePermission(PERMISSIONS.CLASSES_READ);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [cityFilter, setCityFilter] = useState<SelectableCity | null>(null);
  const [parkFilter, setParkFilter] = useState<SelectablePark | null>(null);
  const [statusFilter, setStatusFilter] = useState<ClassesStatusFilter>("all");

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data, isLoading, isFetching, isError, refetch } = useClassesList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    park: parkFilter ? parkFilter._id : undefined,
    city: !parkFilter && cityFilter ? cityFilter._id : undefined,
    status: statusFilter,
    sortBy: "name",
    sortOrder: "asc",
  });

  const setStatusMutation = useSetClassStatus();

  const [formDialog, setFormDialog] = useState<{ open: boolean; classItem: Class | null }>({
    open: false,
    classItem: null,
  });
  const [viewingClass, setViewingClass] = useState<Class | null>(null);

  const hasActiveFilters =
    Boolean(debouncedSearch) || !!cityFilter || !!parkFilter || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setCityFilter(null);
    setParkFilter(null);
    setStatusFilter("all");
    setPage(1);
  };

  const handleCityChange = (city: SelectableCity | null) => {
    setCityFilter(city);
    setParkFilter(null);
    setPage(1);
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setParkFilter(park);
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

  const handleToggleStatus = (classItem: Class) => {
    const nextActive = !classItem.isActive;
    setStatusMutation.mutate(
      { id: classItem._id, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Class ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: showApiError,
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

  const classes = data?.classes ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Classes</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Manage recurring classes across all parks.
          </p>
        </div>
        <Button onClick={() => setFormDialog({ open: true, classItem: null })} className="shadow-sm">
          <Plus className="size-4" />
          Add class
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border bg-card p-1.5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by class name"
            className="border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <div className="w-full sm:w-36">
          <CitySelector id="city-filter" value={cityFilter} onChange={handleCityChange} activeOnly={false} placeholder="All cities" />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <div className="w-full sm:w-40">
          <ParkSelector
            id="park-filter"
            value={parkFilter}
            onChange={handleParkChange}
            cityId={cityFilter?._id}
            activeOnly={false}
            placeholder="All parks"
            disabledMessage="Select a city first"
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as ClassesStatusFilter);
            setPage(1);
          }}
        >
          <SelectTrigger
            id="status-filter"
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
            {pagination.total} {pagination.total === 1 ? "class" : "classes"}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load classes. Please try again.</span>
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
                  Time
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Dates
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
                      <Skeleton className="h-4 w-28" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="ml-auto size-7 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))
              ) : classes.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <CalendarDays className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching classes" : "No classes yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : "Get started by adding your first class."}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setFormDialog({ open: true, classItem: null })}>
                          <Plus className="size-4" />
                          Add class
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                classes.map((classItem) => (
                  <TableRow key={classItem._id} className="group">
                    <TableCell className="py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                          <CalendarDays className="size-4" />
                        </div>
                        <p className="truncate text-sm font-medium leading-tight">{classItem.name}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm">
                        <Trees className="size-3.5 text-muted-foreground" />
                        {classItem.park.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatTime(classItem.startTime)} – {formatTime(classItem.endTime)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {classItem.datesCount ?? 0}
                    </TableCell>
                    <TableCell>
                      <StatusIndicator active={classItem.isActive} />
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
                          <DropdownMenuItem onClick={() => setViewingClass(classItem)}>
                            <Eye className="size-4" />
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setFormDialog({ open: true, classItem })}>
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={setStatusMutation.isPending}
                            onClick={() => handleToggleStatus(classItem)}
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

      <ClassFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        classItem={formDialog.classItem}
      />
      <ClassViewDialog classItem={viewingClass} onOpenChange={(open) => !open && setViewingClass(null)} />
    </div>
  );
}
