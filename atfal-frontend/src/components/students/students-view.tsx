"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Baby,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderKanban,
  Loader2,
  MoreHorizontal,
  Move,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { StatusIndicator } from "@/components/users/status-indicator";
import { ChangeGroupDialog } from "@/components/students/change-group-dialog";
import { StudentFormDialog } from "@/components/students/student-form-dialog";
import { StudentViewDialog } from "@/components/students/student-view-dialog";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { ExportMenu } from "@/components/shared/export-menu";
import { ImportDialog } from "@/components/shared/import-dialog";
import { TableRowsSkeleton } from "@/components/shared/table-rows-skeleton";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { GroupSelector, type SelectableGroup } from "@/components/shared/group-selector";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import { useInvalidateStudents, useSetStudentStatus, useStudentsList } from "@/hooks/use-students";
import { ApiError } from "@/lib/api-client";
import { GENDER_LABELS } from "@/lib/gender";
import { PERMISSIONS } from "@/lib/permissions";
import { studentsApi } from "@/lib/students-api";
import { getInitials } from "@/lib/utils";
import type {
  ListStudentsParams,
  Student,
  StudentImportSample,
  StudentsStatusFilter,
} from "@/types/student";

const STUDENT_NOUN = { singular: "student", plural: "students" };

function renderImportSample(sample: StudentImportSample) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-medium">
          {sample.name} <span className="font-normal text-muted-foreground">s/o {sample.fatherName}</span>
        </p>
        <p className="truncate text-xs text-muted-foreground">{sample.group}</p>
      </div>
      <div className="shrink-0 text-right text-xs text-muted-foreground">
        <p>{sample.dateOfBirth}</p>
        <p>
          {GENDER_LABELS[sample.gender]}
          {!sample.isActive && " · Inactive"}
        </p>
      </div>
    </div>
  );
}

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function StudentsView() {
  const hasAccess = usePermission(PERMISSIONS.ATFAL_READ);
  const canManage = usePermission(PERMISSIONS.ATFAL_MANAGE);
  const invalidateStudents = useInvalidateStudents();
  const [importOpen, setImportOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [cityFilter, setCityFilter] = useState<SelectableCity | null>(null);
  const [parkFilter, setParkFilter] = useState<SelectablePark | null>(null);
  const [groupFilter, setGroupFilter] = useState<SelectableGroup | null>(null);
  const [statusFilter, setStatusFilter] = useState<StudentsStatusFilter>("all");

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  // Shared by the list and Export, so an export is exactly what's on screen
  // (all pages of it).
  const filterParams: ListStudentsParams = {
    search: debouncedSearch || undefined,
    group: groupFilter ? groupFilter._id : undefined,
    park: !groupFilter && parkFilter ? parkFilter._id : undefined,
    status: statusFilter,
    sortBy: "name",
    sortOrder: "asc",
  };
  const { data, isLoading, isFetching, isError, refetch } = useStudentsList({
    ...filterParams,
    page,
    limit: PAGE_SIZE,
  });

  const setStatusMutation = useSetStudentStatus();

  const [formDialog, setFormDialog] = useState<{ open: boolean; student: Student | null }>({
    open: false,
    student: null,
  });
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [movingStudent, setMovingStudent] = useState<Student | null>(null);

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    !!cityFilter ||
    !!parkFilter ||
    !!groupFilter ||
    statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setCityFilter(null);
    setParkFilter(null);
    setGroupFilter(null);
    setStatusFilter("all");
    setPage(1);
  };

  const handleCityChange = (city: SelectableCity | null) => {
    setCityFilter(city);
    setParkFilter(null);
    setGroupFilter(null);
    setPage(1);
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setParkFilter(park);
    setGroupFilter(null);
    setPage(1);
  };

  const handleGroupChange = (group: SelectableGroup | null) => {
    setGroupFilter(group);
    setPage(1);
  };

  const handleToggleStatus = (student: Student) => {
    const nextActive = !student.isActive;
    setStatusMutation.mutate(
      { id: student._id, isActive: nextActive },
      {
        onSuccess: () => {
          toast.success(`Student ${nextActive ? "activated" : "deactivated"} successfully.`);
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

  const students = data?.students ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Atfal</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Manage registered students across all groups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportMenu
            onExport={(format) => studentsApi.exportFile(filterParams, format)}
            disabled={!data?.pagination.total}
          />
          {canManage && (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="size-4" />
              Import
            </Button>
          )}
          <Button onClick={() => setFormDialog({ open: true, student: null })} className="shadow-sm">
            <Plus className="size-4" />
            Add student
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card p-1.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or father's name"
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

        <div className="w-full sm:w-40">
          <GroupSelector
            id="group-filter"
            value={groupFilter}
            onChange={handleGroupChange}
            parkId={parkFilter?._id}
            activeOnly={false}
            placeholder="All groups"
            disabledMessage="Select a park first"
          />
        </div>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as StudentsStatusFilter);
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
            {pagination.total} {pagination.total === 1 ? "student" : "students"}
          </span>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Failed to load students. Please try again.</span>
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
                  Group
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Gender
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Date of birth
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRowsSkeleton rows={6} columns={6} />
              ) : students.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="h-72 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                        <Baby className="size-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters ? "No matching students" : "No students yet"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search or filters."
                            : "Get started by adding your first student."}
                        </p>
                      </div>
                      {hasActiveFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setFormDialog({ open: true, student: null })}>
                          <Plus className="size-4" />
                          Add student
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                students.map((student) => (
                  <TableRow key={student._id} className="group">
                    <TableCell className="py-3">
                      <Link
                        href={`/dashboard/atfal/${student._id}`}
                        className="flex items-center gap-3 hover:opacity-80"
                      >
                        <Avatar className="size-9">
                          <AvatarFallback className="bg-muted font-medium text-muted-foreground">
                            {getInitials(student.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium leading-tight">{student.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            s/o {student.fatherName}
                          </p>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm">
                        <FolderKanban className="size-3.5 text-muted-foreground" />
                        {student.group?.name ?? <span className="text-muted-foreground italic">No group</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {GENDER_LABELS[student.gender]}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(student.dateOfBirth)}
                    </TableCell>
                    <TableCell>
                      <StatusIndicator active={student.isActive} />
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
                          <DropdownMenuItem onClick={() => setViewingStudent(student)}>
                            <Eye className="size-4" />
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setFormDialog({ open: true, student })}
                          >
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setMovingStudent(student)}>
                            <Move className="size-4" />
                            Move to another group
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={setStatusMutation.isPending}
                            onClick={() => handleToggleStatus(student)}
                          >
                            {student.isActive ? (
                              <ShieldOff className="size-4" />
                            ) : (
                              <ShieldCheckIcon className="size-4" />
                            )}
                            {student.isActive ? "Deactivate" : "Activate"}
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

      <StudentFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        student={formDialog.student}
      />
      <StudentViewDialog student={viewingStudent} onOpenChange={(open) => !open && setViewingStudent(null)} />
      <ChangeGroupDialog student={movingStudent} onOpenChange={(open) => !open && setMovingStudent(null)} />
      {canManage && (
        <ImportDialog<StudentImportSample>
          open={importOpen}
          onOpenChange={setImportOpen}
          title="Import Atfal"
          noun={STUDENT_NOUN}
          onDownloadTemplate={studentsApi.downloadImportTemplate}
          onPreview={studentsApi.previewImport}
          onImport={studentsApi.importFile}
          onImported={() => invalidateStudents()}
          renderSample={renderImportSample}
        />
      )}
    </div>
  );
}
