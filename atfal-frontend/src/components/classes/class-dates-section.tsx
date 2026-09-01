"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, CalendarPlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAddClassDate, useClass, useRemoveClassDate } from "@/hooks/use-classes";
import { ApiError } from "@/lib/api-client";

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

/**
 * Manages a Class's scheduled dates (add/remove), split into Upcoming/Past.
 * Lives inside ClassFormDialog once a Class exists — dates can't be attached
 * before the Class itself has been created.
 */
export function ClassDatesSection({ classId }: { classId: string }) {
  const [dateInput, setDateInput] = useState("");
  const { data, isLoading } = useClass(classId);
  const addMutation = useAddClassDate();
  const removeMutation = useRemoveClassDate();

  const dates = data?.class.dates ?? [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = dates.filter((d) => d.date.slice(0, 10) >= todayIso);
  const past = dates.filter((d) => d.date.slice(0, 10) < todayIso);

  const handleAdd = () => {
    if (!dateInput) return;
    addMutation.mutate(
      { classId, date: dateInput },
      {
        onSuccess: () => setDateInput(""),
        onError: showApiError,
      }
    );
  };

  const handleRemove = (dateId: string) => {
    removeMutation.mutate({ classId, dateId }, { onError: showApiError });
  };

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Scheduled dates</p>
        <span className="text-xs text-muted-foreground">{dates.length} total</span>
      </div>

      <div className="flex gap-2">
        <Input
          type="date"
          value={dateInput}
          onChange={(e) => setDateInput(e.target.value)}
          disabled={addMutation.isPending}
          className="flex-1"
        />
        <Button type="button" size="sm" onClick={handleAdd} disabled={!dateInput || addMutation.isPending}>
          {addMutation.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CalendarPlus className="size-4" />
          )}
          Add
        </Button>
      </div>

      {isLoading ? (
        <p className="text-xs text-muted-foreground">Loading dates...</p>
      ) : dates.length === 0 ? (
        <p className="text-xs text-muted-foreground">No dates scheduled yet.</p>
      ) : (
        <div className="space-y-3">
          {upcoming.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Upcoming ({upcoming.length})
              </p>
              {upcoming.map((d) => (
                <DateRow
                  key={d._id}
                  dateId={d._id}
                  dateValue={d.date}
                  onRemove={() => handleRemove(d._id)}
                  disabled={removeMutation.isPending}
                />
              ))}
            </div>
          )}
          {past.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Past ({past.length})
              </p>
              {past.map((d) => (
                <DateRow
                  key={d._id}
                  dateId={d._id}
                  dateValue={d.date}
                  past
                  onRemove={() => handleRemove(d._id)}
                  disabled={removeMutation.isPending}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DateRow({
  dateValue,
  dateId,
  onRemove,
  disabled,
  past,
}: {
  dateValue: string;
  dateId: string;
  onRemove: () => void;
  disabled?: boolean;
  past?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm ${
        past ? "opacity-60" : ""
      }`}
    >
      <span>{formatDate(dateValue)}</span>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={`/dashboard/attendance/sessions/${dateId}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          <CalendarCheck className="size-3.5" />
          Take attendance
        </Link>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="text-muted-foreground hover:text-destructive disabled:opacity-50"
          aria-label="Remove date"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
