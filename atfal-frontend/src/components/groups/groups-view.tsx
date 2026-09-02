"use client";

import { useState } from "react";
import Link from "next/link";
import {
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { GroupFormDialog } from "@/components/groups/group-form-dialog";
import { DeleteGroupDialog } from "@/components/groups/delete-group-dialog";
import { StatusIndicator } from "@/components/users/status-indicator";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { TableRowsSkeleton } from "@/components/shared/table-rows-skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import { useGroupsList, useSetGroupStatus } from "@/hooks/use-groups";
import { ApiError } from "@/lib/api-client";
import { PERMISSIONS } from "@/lib/permissions";
import type { Group, GroupsStatusFilter } from "@/types/group";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function GroupsView() {
  const hasAccess = usePermission(PERMISSIONS.GROUPS_READ);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [cityFilter, setCityFilter] = useState<SelectableCity | null>(null);
  const [parkFilter, setParkFilter] = useState<SelectablePark | null>(null);
  const [statusFilter, setStatusFilter] = useState<GroupsStatusFilter>("all");

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data, isLoading, isFetching, isError, refetch } = useGroupsList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    park: parkFilter?._id,
    city: !parkFilter ? cityFilter?._id : undefined,
    status: statusFilter,
    sortBy: "name",
    sortOrder: "asc",
  });

  const setStatusMutation = useSetGroupStatus();

  const [formDialog, setFormDialog] = useState<{ open: boolean; group: Group | null }>({
    open: false,
    group: null,
  });
  const [deletingGroup, setDeletingGroup] = useState<Group | null>(null);

  const hasActiveFilters = Boolean(debouncedSearch) || !!cityFilter || !!parkFilter || statusFilter !== "all";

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

  const handleToggleStatus = (group: Group) => {
    const nextActive = !group.isActive;
    setStatusMutation.mutate(
      { id: group._id, isActive: nextActive },
      {
        onSuccess: () => {
          toast.success(`Group ${nextActive ? "activated" : "deactivated"} successfully.`);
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

  const groups = data?.groups ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Groups</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Every group across all cities and parks you have access to.
          </p>
        </div>
        <Button onClick={() => setFormDialog({ open: true, group: null })} className="shadow-sm">
          <Plus className="size-4" />
          Add group
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card p-1.5 shadow-sm sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by group name"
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

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter((value as GroupsStatusFilter) ?? "all");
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
          className={`overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm transition-opacity ${
            isFetching && !isLoading ? "opacity-60" : ""
          }`}
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Name
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Park
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  City
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Created
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRowsSkeleton rows={6} columns={6} avatarShape="square" />
              ) : groups.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="h-72 text-center">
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
                            : "Get started by adding your first group."}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setFormDialog({ open: true, group: null })}>
                          <Plus className="size-4" />
                          Add group
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                groups.map((group) => {
                  const cityId = group.park.city?._id;
                  const detailHref = cityId
                    ? `/dashboard/cities/${cityId}/parks/${group.park._id}/groups/${group._id}`
                    : undefined;
                  return (
                    <TableRow key={group._id} className="group">
                      <TableCell className="py-3">
                        {detailHref ? (
                          <Link href={detailHref} className="flex items-center gap-3 hover:opacity-80">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                              <FolderKanban className="size-4" />
                            </div>
                            <span className="truncate text-sm font-medium leading-tight">{group.name}</span>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                              <FolderKanban className="size-4" />
                            </div>
                            <span className="truncate text-sm font-medium leading-tight">{group.name}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Trees className="size-3.5" />
                          {group.park.name}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {group.park.city?.name ?? "—"}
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
                            {detailHref && (
                              <DropdownMenuItem render={<Link href={detailHref} />}>
                                <Eye className="size-4" />
                                View details
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => setFormDialog({ open: true, group })}>
                              <Pencil className="size-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={setStatusMutation.isPending}
                              onClick={() => handleToggleStatus(group)}
                            >
                              {group.isActive ? (
                                <ShieldOff className="size-4" />
                              ) : (
                                <ShieldCheckIcon className="size-4" />
                              )}
                              {group.isActive ? "Deactivate" : "Activate"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingGroup(group)}
                            >
                              <Trash2 className="size-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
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

      <GroupFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        group={formDialog.group}
      />
      <DeleteGroupDialog group={deletingGroup} onOpenChange={(open) => !open && setDeletingGroup(null)} />
    </div>
  );
}
