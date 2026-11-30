"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  GraduationCap,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Trash2,
  UserCog,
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
import { DeleteUserDialog } from "@/components/users/delete-user-dialog";
import { StatusIndicator } from "@/components/users/status-indicator";
import { TableRowsSkeleton } from "@/components/shared/table-rows-skeleton";
import { UserAvatar } from "@/components/users/user-avatar";
import { UserFormDialog } from "@/components/users/user-form-dialog";
import { UserViewDialog } from "@/components/users/user-view-dialog";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { useCurrentUser } from "@/hooks/use-auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import { useSetUserStatus, useUsersList } from "@/hooks/use-users";
import { ApiError } from "@/lib/api-client";
import { PERMISSIONS } from "@/lib/permissions";
import type { Role } from "@/lib/roles";
import type { User } from "@/types/user";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const ROLE_ICONS: Partial<Record<Role, React.ComponentType<{ className?: string }>>> = {
  MURABBI: GraduationCap,
  MUAWIN: UserCog,
};

/**
 * Role-filtered list view reused by both the Murabbi and Muawin pages — same
 * search/status/table/pagination shape and the same Users CRUD dialogs as
 * `UsersView`, just with `role` fixed rather than user-selectable.
 *
 * The icon is resolved here (from `role`) rather than accepted as a prop —
 * `page.tsx` is a Server Component and a component reference can't cross the
 * server/client boundary as a prop.
 */
export function RoleUsersView({
  role,
  title,
  description,
  addLabel,
}: {
  role: Role;
  title: string;
  description: string;
  addLabel: string;
}) {
  const Icon = ROLE_ICONS[role] ?? UserCog;
  const { data: currentUser } = useCurrentUser();
  const hasAccess = usePermission(PERMISSIONS.USERS_READ);
  // View-only roles (e.g. Markazi Team) see the list but none of the actions.
  const canManage = usePermission(PERMISSIONS.USERS_MANAGE) === true;

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const { data, isLoading, isFetching, isError, refetch } = useUsersList({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    role,
    status: statusFilter,
    sortBy: "name",
    sortOrder: "asc",
  });

  const setStatusMutation = useSetUserStatus();

  const [formDialog, setFormDialog] = useState<{ open: boolean; user: User | null }>({
    open: false,
    user: null,
  });
  const [viewingUser, setViewingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setPage(1);
  };

  const handleToggleStatus = (user: User) => {
    const nextActive = !user.isActive;
    setStatusMutation.mutate(
      { id: user._id, isActive: nextActive },
      {
        onSuccess: () => {
          toast.success(`${title} ${nextActive ? "activated" : "deactivated"} successfully.`);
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

  const users = data?.users ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
        {canManage && (
          <Button onClick={() => setFormDialog({ open: true, user: null })} className="shadow-sm">
            <Plus className="size-4" />
            {addLabel}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card p-1.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or email"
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
            setStatusFilter(value as "all" | "active" | "inactive");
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
            {pagination.total} {pagination.total === 1 ? title.toLowerCase() : `${title.toLowerCase()}s`}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load {title.toLowerCase()}s. Please try again.</span>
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
                <TableRowsSkeleton rows={6} columns={4} />
              ) : users.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <Icon className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? `No matching ${title.toLowerCase()}s` : `No ${title.toLowerCase()}s yet`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : canManage
                              ? `Get started by adding your first ${title.toLowerCase()}.`
                              : `No ${title.toLowerCase()}s have been added yet.`}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        canManage && (
                          <Button size="sm" onClick={() => setFormDialog({ open: true, user: null })}>
                            <Plus className="size-4" />
                            {addLabel}
                          </Button>
                        )
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const isSelf = currentUser?._id === user._id;
                  return (
                    <TableRow key={user._id} className="group">
                      <TableCell className="py-3">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={user.name} role={user.role} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium leading-tight">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusIndicator active={user.isActive} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(user.createdAt)}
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
                            <DropdownMenuItem onClick={() => setViewingUser(user)}>
                              <Eye className="size-4" />
                              View details
                            </DropdownMenuItem>
                            {canManage && (
                              <>
                                <DropdownMenuItem onClick={() => setFormDialog({ open: true, user })}>
                                  <Pencil className="size-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={isSelf || setStatusMutation.isPending}
                                  onClick={() => handleToggleStatus(user)}
                                >
                                  {user.isActive ? (
                                    <ShieldOff className="size-4" />
                                  ) : (
                                    <ShieldCheckIcon className="size-4" />
                                  )}
                                  {user.isActive ? "Deactivate" : "Activate"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  disabled={isSelf}
                                  onClick={() => setDeletingUser(user)}
                                >
                                  <Trash2 className="size-4" />
                                  Delete
                                </DropdownMenuItem>
                              </>
                            )}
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

      <UserFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        user={formDialog.user}
        defaultRole={role}
      />
      <UserViewDialog user={viewingUser} onOpenChange={(open) => !open && setViewingUser(null)} />
      <DeleteUserDialog user={deletingUser} onOpenChange={(open) => !open && setDeletingUser(null)} />
    </div>
  );
}
