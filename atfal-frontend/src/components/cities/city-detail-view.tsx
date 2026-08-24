"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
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
import { CityFormDialog } from "@/components/cities/city-form-dialog";
import { DeleteParkDialog } from "@/components/parks/delete-park-dialog";
import { ParkFormDialog } from "@/components/parks/park-form-dialog";
import { StatusIndicator } from "@/components/users/status-indicator";
import { useCurrentUser } from "@/hooks/use-auth";
import { useCity, useSetCityStatus } from "@/hooks/use-cities";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useParksList, useSetParkStatus } from "@/hooks/use-parks";
import { ApiError } from "@/lib/api-client";
import type { ParksStatusFilter, Park } from "@/types/park";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function CityDetailView({ cityId }: { cityId: string }) {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  useEffect(() => {
    if (!isLoadingCurrentUser && currentUser && currentUser.role !== "SUPER_ADMIN") {
      router.replace("/dashboard");
    }
  }, [isLoadingCurrentUser, currentUser, router]);

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const { data: cityData, isLoading: isLoadingCity, isError: isCityError } = useCity(
    isSuperAdmin ? cityId : undefined
  );
  const setCityStatusMutation = useSetCityStatus();
  const [editingCity, setEditingCity] = useState(false);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<ParksStatusFilter>("all");
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data: parksData, isLoading, isFetching, isError, refetch } = useParksList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: statusFilter,
    city: cityId,
    sortBy: "name",
    sortOrder: "asc",
  });

  const setParkStatusMutation = useSetParkStatus();

  const [parkFormDialog, setParkFormDialog] = useState<{ open: boolean; park: Park | null }>({
    open: false,
    park: null,
  });
  const [deletingPark, setDeletingPark] = useState<Park | null>(null);

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setPage(1);
  };

  const handleToggleCityStatus = () => {
    if (!cityData) return;
    const nextActive = !cityData.city.isActive;
    setCityStatusMutation.mutate(
      { id: cityId, isActive: nextActive },
      {
        onSuccess: () => toast.success(`City ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: (error) => {
          const message =
            error instanceof ApiError ? error.errors?.join(" ") || error.message : "Something went wrong.";
          toast.error(message);
        },
      }
    );
  };

  const handleTogglePark = (park: Park) => {
    const nextActive = !park.isActive;
    setParkStatusMutation.mutate(
      { id: park._id, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Park ${nextActive ? "activated" : "deactivated"} successfully.`),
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

  if (!isSuperAdmin) {
    return null;
  }

  if (isLoadingCity) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isCityError || !cityData) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/cities" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Cities
        </Link>
        <Alert variant="destructive">
          <AlertDescription>City not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const city = cityData.city;
  const parks = parksData?.parks ?? [];
  const pagination = parksData?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/cities"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Cities
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Building2 className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{city.name}</h1>
              <StatusIndicator active={city.isActive} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {city.parksCount} {city.parksCount === 1 ? "park" : "parks"} · {city.activeParksCount} active
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditingCity(true)}>
            <Pencil className="size-3.5" />
            Edit city
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={setCityStatusMutation.isPending}
            onClick={handleToggleCityStatus}
          >
            {city.isActive ? <ShieldOff className="size-3.5" /> : <ShieldCheckIcon className="size-3.5" />}
            {city.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Parks</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Parks that belong to {city.name}.</p>
        </div>
        <Button
          onClick={() => setParkFormDialog({ open: true, park: null })}
          className="shadow-sm"
        >
          <Plus className="size-4" />
          Add park
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border bg-card p-1.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search parks by name"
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
            setStatusFilter(value as ParksStatusFilter);
            setPage(1);
          }}
        >
          <SelectTrigger
            id="park-status-filter"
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
            {pagination.total} {pagination.total === 1 ? "park" : "parks"}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load parks. Please try again.</span>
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
                  Groups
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
                        <Skeleton className="h-3.5 w-32" />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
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
              ) : parks.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <Trees className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching parks" : "No parks yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : `Get started by adding the first park in ${city.name}.`}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setParkFormDialog({ open: true, park: null })}>
                          <Plus className="size-4" />
                          Add park
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                parks.map((park) => (
                  <TableRow key={park._id} className="group">
                    <TableCell className="py-3">
                      <Link
                        href={`/dashboard/cities/${cityId}/parks/${park._id}`}
                        className="flex items-center gap-3 hover:opacity-80"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                          <Trees className="size-4" />
                        </div>
                        <span className="truncate text-sm font-medium leading-tight">{park.name}</span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <FolderKanban className="size-3.5" />
                        <span>
                          {park.groupsCount} {park.groupsCount === 1 ? "group" : "groups"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusIndicator active={park.isActive} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(park.createdAt)}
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
                            render={<Link href={`/dashboard/cities/${cityId}/parks/${park._id}`} />}
                          >
                            <Eye className="size-4" />
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setParkFormDialog({ open: true, park })}>
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={setParkStatusMutation.isPending}
                            onClick={() => handleTogglePark(park)}
                          >
                            {park.isActive ? (
                              <ShieldOff className="size-4" />
                            ) : (
                              <ShieldCheckIcon className="size-4" />
                            )}
                            {park.isActive ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onClick={() => setDeletingPark(park)}>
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

      <CityFormDialog open={editingCity} onOpenChange={setEditingCity} city={city} />
      <ParkFormDialog
        open={parkFormDialog.open}
        onOpenChange={(open) => setParkFormDialog((prev) => ({ ...prev, open }))}
        park={parkFormDialog.park}
        defaultCityId={cityId}
      />
      <DeleteParkDialog park={deletingPark} onOpenChange={(open) => !open && setDeletingPark(null)} />
    </div>
  );
}
