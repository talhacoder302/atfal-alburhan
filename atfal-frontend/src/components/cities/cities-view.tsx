"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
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
import { DeleteCityDialog } from "@/components/cities/delete-city-dialog";
import { StatusIndicator } from "@/components/users/status-indicator";
import { useCurrentUser } from "@/hooks/use-auth";
import { useCitiesList, useSetCityStatus } from "@/hooks/use-cities";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError } from "@/lib/api-client";
import type { City, CitiesStatusFilter } from "@/types/city";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function CitiesView() {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<CitiesStatusFilter>("all");

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  useEffect(() => {
    if (!isLoadingCurrentUser && currentUser && currentUser.role !== "SUPER_ADMIN") {
      router.replace("/dashboard");
    }
  }, [isLoadingCurrentUser, currentUser, router]);

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const { data, isLoading, isFetching, isError, refetch } = useCitiesList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: statusFilter,
    sortBy: "name",
    sortOrder: "asc",
  });

  const setStatusMutation = useSetCityStatus();

  const [formDialog, setFormDialog] = useState<{ open: boolean; city: City | null }>({
    open: false,
    city: null,
  });
  const [deletingCity, setDeletingCity] = useState<City | null>(null);

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setPage(1);
  };

  const handleToggleStatus = (city: City) => {
    const nextActive = !city.isActive;
    setStatusMutation.mutate(
      { id: city._id, isActive: nextActive },
      {
        onSuccess: () => {
          toast.success(`City ${nextActive ? "activated" : "deactivated"} successfully.`);
        },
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

  const cities = data?.cities ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Cities</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Manage cities and see how many parks belong to each.
          </p>
        </div>
        <Button onClick={() => setFormDialog({ open: true, city: null })} className="shadow-sm">
          <Plus className="size-4" />
          Add city
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border bg-card p-1.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by city name"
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
            setStatusFilter(value as CitiesStatusFilter);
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
            {pagination.total} {pagination.total === 1 ? "city" : "cities"}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load cities. Please try again.</span>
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
                  Parks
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
                Array.from({ length: 6 }).map((_, i) => (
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
              ) : cities.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <Building2 className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching cities" : "No cities yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : "Get started by adding your first city."}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setFormDialog({ open: true, city: null })}>
                          <Plus className="size-4" />
                          Add city
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                cities.map((city) => (
                  <TableRow key={city._id} className="group">
                    <TableCell className="py-3">
                      <Link
                        href={`/dashboard/cities/${city._id}`}
                        className="flex items-center gap-3 hover:opacity-80"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                          <Building2 className="size-4" />
                        </div>
                        <span className="truncate text-sm font-medium leading-tight">{city.name}</span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Trees className="size-3.5" />
                        <span>
                          {city.parksCount} {city.parksCount === 1 ? "park" : "parks"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusIndicator active={city.isActive} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(city.createdAt)}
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
                          <DropdownMenuItem render={<Link href={`/dashboard/cities/${city._id}`} />}>
                            <Eye className="size-4" />
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setFormDialog({ open: true, city })}>
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={setStatusMutation.isPending}
                            onClick={() => handleToggleStatus(city)}
                          >
                            {city.isActive ? (
                              <ShieldOff className="size-4" />
                            ) : (
                              <ShieldCheckIcon className="size-4" />
                            )}
                            {city.isActive ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeletingCity(city)}
                          >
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

      <CityFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        city={formDialog.city}
      />
      <DeleteCityDialog city={deletingCity} onOpenChange={(open) => !open && setDeletingCity(null)} />
    </div>
  );
}
