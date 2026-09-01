"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity as ActivityIcon, ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStudentActivities } from "@/hooks/use-student-profile";
import { ACTIVITY_TYPE_LABELS, PARTICIPANT_STATUS_BADGE_STYLES, PARTICIPANT_STATUS_LABELS } from "@/types/activity";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ActivitiesTab({ studentId }: { studentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = useStudentActivities(studentId, { page, limit: PAGE_SIZE });

  if (isLoading || !data) {
    return <Skeleton className="h-64 rounded-xl" />;
  }

  const { activities, pagination } = data;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Based on the existing Activities participation system.</p>

      <div
        className={`overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity ${
          isFetching && !isLoading ? "opacity-60" : ""
        }`}
      >
        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <ActivityIcon className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No activity participation recorded yet.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Activity
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Type
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Date
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Park
                </TableHead>
                <TableHead className="h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activities.map((item) => (
                <TableRow key={item.participantId}>
                  <TableCell className="text-sm">
                    <Link
                      href={`/dashboard/activities/${item.activity._id}`}
                      className="font-medium hover:text-brand hover:underline"
                    >
                      {item.activity.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {ACTIVITY_TYPE_LABELS[item.activity.activityType]}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(item.activity.date)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.park?.name ?? "—"}</TableCell>
                  <TableCell>
                    <Badge className={PARTICIPANT_STATUS_BADGE_STYLES[item.status]}>
                      {PARTICIPANT_STATUS_LABELS[item.status]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {pagination.total > 0 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </span>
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
            <span className="px-1">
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
