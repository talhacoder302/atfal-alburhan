"use client";

import Link from "next/link";
import { FolderKanban, History } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentGroupHistory } from "@/hooks/use-student-profile";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function GroupHistoryTab({ studentId }: { studentId: string }) {
  const { data, isLoading } = useStudentGroupHistory(studentId);

  if (isLoading || !data) {
    return <Skeleton className="h-48 rounded-xl" />;
  }

  const { history } = data;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Every group this student has been assigned to, most recent first. Historical attendance and activity
        records stay with the group they were recorded under, even after a move.
      </p>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <History className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No group history available.</p>
          </div>
        ) : (
          <div className="divide-y">
            {history.map((entry, index) => {
              const isCurrent = entry.toDate === null;
              const cityId = entry.park?.city?._id;
              const content = (
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <FolderKanban className="size-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium leading-tight">{entry.group.name}</p>
                        {isCurrent && (
                          <Badge className="bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-400/30">
                            Current
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{entry.park?.name ?? "—"}</p>
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {formatDate(entry.fromDate)} – {entry.toDate ? formatDate(entry.toDate) : "Present"}
                  </div>
                </div>
              );
              return cityId ? (
                <Link
                  key={entry._id ?? index}
                  href={`/dashboard/cities/${cityId}/parks/${entry.park!._id}/groups/${entry.group._id}`}
                  className="block transition-colors hover:bg-muted/40"
                >
                  {content}
                </Link>
              ) : (
                <div key={entry._id ?? index}>{content}</div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
