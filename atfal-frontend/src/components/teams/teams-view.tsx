"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  Loader2,
  RefreshCw,
  Search,
  Trees,
  UserCog,
  UsersRound,
  X,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { TableRowsSkeleton } from "@/components/shared/table-rows-skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import { useGroupsList } from "@/hooks/use-groups";
import { PERMISSIONS } from "@/lib/permissions";

const PAGE_SIZE = 10;

export function TeamsView() {
  const hasAccess = usePermission(PERMISSIONS.GROUPS_READ);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [cityFilter, setCityFilter] = useState<SelectableCity | null>(null);
  const [parkFilter, setParkFilter] = useState<SelectablePark | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data, isLoading, isFetching, isError, refetch } = useGroupsList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    park: parkFilter?._id,
    city: !parkFilter ? cityFilter?._id : undefined,
    status: "active",
    includeTeam: true,
    sortBy: "name",
    sortOrder: "asc",
  });

  const hasActiveFilters = Boolean(debouncedSearch) || !!cityFilter || !!parkFilter;

  const clearFilters = () => {
    setSearchInput("");
    setCityFilter(null);
    setParkFilter(null);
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Teams</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Who&apos;s leading and supporting each active group. Assignments are managed from a group&apos;s own page.
        </p>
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
            <span>Failed to load teams. Please try again.</span>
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
                  Group
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Murabbi
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Muawin(s)
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRowsSkeleton rows={6} columns={4} avatarShape="square" actionColumn={false} />
              ) : groups.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <UsersRound className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching groups" : "No active groups yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : "Team assignments will appear here once groups exist."}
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
                groups.map((group) => {
                  const cityId = group.park.city?._id;
                  const detailHref = cityId
                    ? `/dashboard/cities/${cityId}/parks/${group.park._id}/groups/${group._id}`
                    : undefined;
                  return (
                    <TableRow key={group._id}>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                            <UsersRound className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium leading-tight">{group.name}</p>
                            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                              <Trees className="size-3 shrink-0" />
                              {group.park.name}
                              {group.park.city?.name ? ` · ${group.park.city.name}` : ""}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {group.murabbi ? (
                          <div className="flex items-center gap-1.5 text-sm">
                            <GraduationCap className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate">{group.murabbi.name}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground italic">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {group.muawins && group.muawins.length > 0 ? (
                          <div className="flex items-center gap-1.5 text-sm">
                            <UserCog className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate">{group.muawins.map((m) => m.name).join(", ")}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground italic">None</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {detailHref && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            nativeButton={false}
                            render={<Link href={detailHref} />}
                          >
                            <ExternalLink className="size-4" />
                            <span className="sr-only">Open group</span>
                          </Button>
                        )}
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
    </div>
  );
}
