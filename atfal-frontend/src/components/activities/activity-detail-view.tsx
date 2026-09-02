"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Baby,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck as ShieldCheckIcon,
  ShieldOff,
  Trash2,
  Trees,
  UserMinus,
  Users as UsersIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import { StatusIndicator } from "@/components/users/status-indicator";
import { ActivityFormDialog } from "@/components/activities/activity-form-dialog";
import { AddParticipantsDialog } from "@/components/activities/add-participants-dialog";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/hooks/use-permission";
import {
  useActivity,
  useActivityParticipants,
  useDeleteActivity,
  useRemoveParticipant,
  useSetActivityStatus,
  useUpdateParticipantStatus,
} from "@/hooks/use-activities";
import { ApiError } from "@/lib/api-client";
import { PERMISSIONS } from "@/lib/permissions";
import { formatTime, getInitials } from "@/lib/utils";
import {
  ACTIVITY_TYPE_LABELS,
  PARTICIPANT_STATUSES,
  PARTICIPANT_STATUS_BADGE_STYLES,
  PARTICIPANT_STATUS_LABELS,
} from "@/types/activity";
import type { ActivityParticipant, ParticipantStatus } from "@/types/activity";

const PARTICIPANTS_PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function showApiError(error: unknown) {
  const message =
    error instanceof ApiError
      ? error.errors?.length
        ? error.errors.join(" ")
        : error.message
      : "Something went wrong. Please try again.";
  toast.error(message);
}

export function ActivityDetailView({ activityId }: { activityId: string }) {
  const router = useRouter();
  const hasAccess = usePermission(PERMISSIONS.ACTIVITIES_READ);

  const { data: activityData, isLoading: isLoadingActivity, isError: isActivityError } = useActivity(
    hasAccess ? activityId : undefined
  );
  const setStatusMutation = useSetActivityStatus();
  const deleteMutation = useDeleteActivity();

  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addParticipantsOpen, setAddParticipantsOpen] = useState(false);

  const [participantsPage, setParticipantsPage] = useState(1);
  const [participantsSearchInput, setParticipantsSearchInput] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<ParticipantStatus | "all">("all");
  const debouncedParticipantsSearch = useDebouncedValue(participantsSearchInput, 350);

  const {
    data: participantsData,
    isLoading: isLoadingParticipants,
    isFetching: isFetchingParticipants,
  } = useActivityParticipants(hasAccess ? activityId : undefined, {
    page: participantsPage,
    limit: PARTICIPANTS_PAGE_SIZE,
    search: debouncedParticipantsSearch || undefined,
    group: groupFilter !== "all" ? groupFilter : undefined,
    status: statusFilter,
  });

  const updateStatusMutation = useUpdateParticipantStatus();
  const removeMutation = useRemoveParticipant();
  const [removingParticipant, setRemovingParticipant] = useState<ActivityParticipant | null>(null);

  const hasActiveParticipantFilters = Boolean(debouncedParticipantsSearch) || groupFilter !== "all" || statusFilter !== "all";
  const clearParticipantFilters = () => {
    setParticipantsSearchInput("");
    setGroupFilter("all");
    setStatusFilter("all");
    setParticipantsPage(1);
  };

  const handleToggleActivity = () => {
    if (!activityData) return;
    const nextActive = !activityData.activity.isActive;
    setStatusMutation.mutate(
      { id: activityId, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Activity ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: showApiError,
      }
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(activityId, {
      onSuccess: () => {
        toast.success("Activity deleted successfully.");
        router.push("/dashboard/activities");
      },
      onError: (error) => {
        showApiError(error);
        setDeleting(false);
      },
    });
  };

  const handleStatusChange = (participant: ActivityParticipant, status: string) => {
    updateStatusMutation.mutate(
      { activityId, studentId: participant.student._id, status },
      { onError: showApiError }
    );
  };

  const handleRemoveParticipant = () => {
    if (!removingParticipant) return;
    removeMutation.mutate(
      { activityId, studentId: removingParticipant.student._id },
      {
        onSuccess: () => {
          toast.success(`${removingParticipant.student.name} removed from this activity.`);
          setRemovingParticipant(null);
        },
        onError: (error) => {
          showApiError(error);
          setRemovingParticipant(null);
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

  if (isLoadingActivity) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isActivityError || !activityData) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/activities" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Activities
        </Link>
        <Alert variant="destructive">
          <AlertDescription>Activity not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const activity = activityData.activity;
  const groups = activity.groups ?? [];
  const participants = participantsData?.participants ?? [];
  const pagination = participantsData?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/activities"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Activities
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <CalendarDays className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{activity.name}</h1>
              <StatusIndicator active={activity.isActive} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {ACTIVITY_TYPE_LABELS[activity.activityType]} · {formatDate(activity.date)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={setStatusMutation.isPending}
            onClick={handleToggleActivity}
          >
            {activity.isActive ? <ShieldOff className="size-3.5" /> : <ShieldCheckIcon className="size-3.5" />}
            {activity.isActive ? "Deactivate" : "Activate"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDeleting(true)}>
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        </div>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Activity Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-4 py-1 text-sm sm:justify-start">
              <span className="text-muted-foreground">Date</span>
              <span className="font-medium sm:ml-auto">{formatDate(activity.date)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 py-1 text-sm sm:justify-start">
              <span className="text-muted-foreground">Time</span>
              <span className="font-medium sm:ml-auto">
                {activity.startTime
                  ? `${formatTime(activity.startTime)}${activity.endTime ? ` – ${formatTime(activity.endTime)}` : ""}`
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 py-1 text-sm sm:justify-start">
              <span className="text-muted-foreground">Park</span>
              {activity.park ? (
                <Link
                  href={`/dashboard/cities/${activity.park.city?._id}/parks/${activity.park._id}`}
                  className="ml-auto flex items-center gap-1 font-medium text-brand hover:underline sm:ml-auto"
                >
                  <Trees className="size-3.5" />
                  {activity.park.name}
                </Link>
              ) : (
                <span className="ml-auto flex items-center gap-1 text-muted-foreground italic sm:ml-auto">
                  <Trees className="size-3.5" />
                  No park
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-4 py-1 text-sm sm:justify-start">
              <span className="text-muted-foreground">Location</span>
              <span className="ml-auto flex items-center gap-1 font-medium sm:ml-auto">
                <MapPin className="size-3.5 text-muted-foreground" />
                {activity.location || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 py-1 text-sm sm:justify-start">
              <span className="text-muted-foreground">Participants</span>
              <span className="ml-auto flex items-center gap-1 font-medium sm:ml-auto">
                <UsersIcon className="size-3.5 text-muted-foreground" />
                {activity.participantCount ?? 0}
              </span>
            </div>
          </div>
          {activity.description && (
            <>
              <Separator className="my-3" />
              <p className="text-sm text-muted-foreground">{activity.description}</p>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Groups</CardTitle>
          <p className="text-sm text-muted-foreground">
            Groups currently represented among this activity&apos;s participants.
          </p>
        </CardHeader>
        <CardContent>
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
              <FolderKanban className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No participants added yet.</p>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {groups.map((group) => {
                const groupContent = (
                  <div className="flex items-center gap-2">
                    <FolderKanban className="size-4 text-muted-foreground" />
                    <span className="font-medium">{group.name}</span>
                  </div>
                );
                if (!activity.park) {
                  return (
                    <div
                      key={group._id}
                      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                    >
                      {groupContent}
                      <span className="text-xs text-muted-foreground">{group.participantCount} Atfal</span>
                    </div>
                  );
                }
                return (
                  <Link
                    key={group._id}
                    href={`/dashboard/cities/${activity.park.city?._id}/parks/${activity.park._id}/groups/${group._id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/40"
                  >
                    {groupContent}
                    <span className="text-xs text-muted-foreground">{group.participantCount} Atfal</span>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>
                Participants{" "}
                {pagination && <span className="font-normal text-muted-foreground">({pagination.total})</span>}
              </CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">Atfal registered for this activity.</p>
            </div>
            <Button size="sm" onClick={() => setAddParticipantsOpen(true)}>
              <Plus className="size-4" />
              Add participants
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/20 p-1.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name or father's name"
                className="h-8 border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
                value={participantsSearchInput}
                onChange={(e) => {
                  setParticipantsSearchInput(e.target.value);
                  setParticipantsPage(1);
                }}
              />
            </div>
            <Separator orientation="vertical" className="hidden h-6 sm:block" />
            <Select
              value={groupFilter}
              onValueChange={(value) => {
                setGroupFilter(value ?? "all");
                setParticipantsPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-36">
                <SelectValue placeholder="All groups">
                  {(value: string | null) => {
                    const match = groups.find((g) => g._id === value);
                    return match ? match.name : "All groups";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All groups</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g._id} value={g._id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Separator orientation="vertical" className="hidden h-6 sm:block" />
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter((value as ParticipantStatus | "all") ?? "all");
                setParticipantsPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-full border-0 bg-transparent shadow-none focus-visible:ring-0 sm:w-32">
                <SelectValue placeholder="All statuses">
                  {(value: string | null) =>
                    value && value !== "all" ? PARTICIPANT_STATUS_LABELS[value as ParticipantStatus] : "All statuses"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {PARTICIPANT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {PARTICIPANT_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasActiveParticipantFilters && (
              <>
                <Separator orientation="vertical" className="hidden h-6 sm:block" />
                <Button variant="ghost" size="sm" className="h-8" onClick={clearParticipantFilters}>
                  <X className="size-3.5" />
                  Clear
                </Button>
              </>
            )}
          </div>

          <div
            className={`overflow-hidden rounded-lg border transition-opacity ${
              isFetchingParticipants && !isLoadingParticipants ? "opacity-60" : ""
            }`}
          >
            {isLoadingParticipants ? (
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
            ) : participants.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <Baby className="size-6 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {hasActiveParticipantFilters ? "No matching participants." : "No participants added yet."}
                </p>
                {hasActiveParticipantFilters ? (
                  <Button variant="outline" size="sm" onClick={clearParticipantFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setAddParticipantsOpen(true)}>
                    <Plus className="size-4" />
                    Add participants
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y">
                {participants.map((participant) => (
                  <div key={participant._id} className="flex items-center justify-between gap-3 p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="size-9">
                        <AvatarFallback className="bg-muted font-medium text-muted-foreground">
                          {getInitials(participant.student.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium leading-tight">{participant.student.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          s/o {participant.student.fatherName} · {participant.group?.name ?? "Deleted group"}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Select
                        value={participant.status}
                        onValueChange={(value) => value && handleStatusChange(participant, value)}
                      >
                        <SelectTrigger
                          size="sm"
                          className={`h-7 w-32 border-0 text-xs font-medium ring-1 ring-inset ${PARTICIPANT_STATUS_BADGE_STYLES[participant.status]}`}
                        >
                          <SelectValue>
                            {(value: string | null) =>
                              PARTICIPANT_STATUS_LABELS[(value as ParticipantStatus) ?? "REGISTERED"]
                            }
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {PARTICIPANT_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {PARTICIPANT_STATUS_LABELS[s]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setRemovingParticipant(participant)}
                      >
                        <UserMinus className="size-4" />
                        <span className="sr-only">Remove participant</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {pagination && pagination.total > 0 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Showing {(pagination.page - 1) * pagination.limit + 1}–
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={pagination.page <= 1 || isFetchingParticipants}
                  onClick={() => setParticipantsPage((p) => Math.max(p - 1, 1))}
                >
                  <ChevronLeft className="size-4" />
                  <span className="sr-only">Previous page</span>
                </Button>
                <span className="px-1">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={pagination.page >= pagination.totalPages || isFetchingParticipants}
                  onClick={() => setParticipantsPage((p) => p + 1)}
                >
                  <ChevronRight className="size-4" />
                  <span className="sr-only">Next page</span>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ActivityFormDialog open={editing} onOpenChange={setEditing} activity={activity} />
      <AddParticipantsDialog open={addParticipantsOpen} onOpenChange={setAddParticipantsOpen} activity={activity} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${activity.name}?`}
        description="This activity will be archived and hidden from all lists. This action cannot be undone."
        confirmLabel="Delete"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
      <ConfirmDialog
        open={!!removingParticipant}
        onOpenChange={(open) => !open && setRemovingParticipant(null)}
        title={`Remove ${removingParticipant?.student.name}?`}
        description="They will be removed from this activity's roster. This action cannot be undone."
        confirmLabel="Remove"
        icon={UserMinus}
        isPending={removeMutation.isPending}
        onConfirm={handleRemoveParticipant}
      />
    </div>
  );
}
