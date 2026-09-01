"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api-client";
import { useCreateActivity, useUpdateActivity } from "@/hooks/use-activities";
import { usePark, useParksList } from "@/hooks/use-parks";
import { ACTIVITY_TYPES, ACTIVITY_TYPE_LABELS } from "@/types/activity";
import type { Activity, ActivityType } from "@/types/activity";

const formSchema = z
  .object({
    name: z.string().min(2, "Activity name must be at least 2 characters"),
    activityType: z.enum(ACTIVITY_TYPES, { error: "Select an activity type" }),
    date: z.string().min(1, "Date is required"),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    location: z.string().max(200, "Location must be at most 200 characters").optional(),
    description: z.string().max(500, "Description must be at most 500 characters").optional(),
    isActive: z.boolean(),
  })
  .refine((values) => !values.startTime || !values.endTime || values.endTime > values.startTime, {
    message: "End time must be after start time",
    path: ["endTime"],
  });

type FormValues = z.infer<typeof formSchema>;

type ActivityFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activity?: Activity | null;
  /** When set, the activity is created directly into this Park and the Park field is hidden. */
  parkId?: string;
};

const DEFAULT_VALUES: FormValues = {
  name: "",
  activityType: "SWIMMING",
  date: "",
  startTime: "",
  endTime: "",
  location: "",
  description: "",
  isActive: true,
};

export function ActivityFormDialog({ open, onOpenChange, activity, parkId }: ActivityFormDialogProps) {
  const router = useRouter();
  const isEdit = !!activity;
  const showParkField = !isEdit && !parkId;
  const createMutation = useCreateActivity();
  const updateMutation = useUpdateActivity();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [selectedParkId, setSelectedParkId] = useState<string>("");
  const [parkError, setParkError] = useState<string | null>(null);

  // Re-seed everything whenever the dialog transitions from closed to open,
  // without doing it in an effect (adjust state during render, guarded by a
  // prev-open comparison, per this codebase's pattern).
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedParkId("");
    setParkError(null);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const { data: parksData, isLoading: isLoadingParks } = useParksList({
    status: "active",
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const parks = parksData?.parks ?? [];

  const { data: fixedParkData } = usePark(!isEdit && parkId ? parkId : undefined);
  const fixedParkName = fixedParkData?.park.name;
  const selectedParkName = parks.find((p) => p._id === selectedParkId)?.name;

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      activity
        ? {
            name: activity.name,
            activityType: activity.activityType,
            date: activity.date.slice(0, 10),
            startTime: activity.startTime,
            endTime: activity.endTime,
            location: activity.location,
            description: activity.description,
            isActive: activity.isActive,
          }
        : DEFAULT_VALUES
    );
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activity, parkId]);

  // Default Location to the Park's name once it's known — but only while the
  // field is still empty, so it never clobbers something the admin typed.
  useEffect(() => {
    if (!open || isEdit) return;
    const parkName = parkId ? fixedParkName : selectedParkName;
    if (parkName && !getValues("location")) {
      setValue("location", parkName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, parkId, fixedParkName, selectedParkName]);

  function handleMutationError(error: unknown) {
    if (error instanceof ApiError) {
      const message = error.errors?.length ? error.errors.join(" ") : error.message;
      if (error.errors?.some((e) => e.toLowerCase().includes("park"))) {
        setParkError(message);
      } else if (error.errors?.some((e) => e.toLowerCase().includes("name"))) {
        setError("name", { message });
      } else if (error.errors?.some((e) => e.toLowerCase().includes("time"))) {
        setError("endTime", { message });
      }
      toast.error(message);
      return;
    }
    toast.error("Something went wrong. Please try again.");
  }

  const handleParkChange = (value: string | null) => {
    setSelectedParkId(value ?? "");
    setParkError(null);
  };

  const onSubmit = (values: FormValues) => {
    if (!isEdit) {
      const targetPark = parkId ?? selectedParkId;
      if (!targetPark) {
        setParkError("Park is required.");
        return;
      }
      createMutation.mutate(
        {
          name: values.name.trim(),
          activityType: values.activityType as ActivityType,
          date: values.date,
          startTime: values.startTime || undefined,
          endTime: values.endTime || undefined,
          park: targetPark,
          location: values.location?.trim() || undefined,
          description: values.description?.trim() || undefined,
          isActive: values.isActive,
        },
        {
          onSuccess: (data) => {
            toast.success("Activity created successfully.");
            onOpenChange(false);
            router.push(`/dashboard/activities/${data.activity._id}`);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    updateMutation.mutate(
      {
        id: activity!._id,
        payload: {
          name: values.name.trim(),
          activityType: values.activityType as ActivityType,
          date: values.date,
          startTime: values.startTime ?? "",
          endTime: values.endTime ?? "",
          location: values.location?.trim() ?? "",
          description: values.description?.trim() ?? "",
        },
      },
      {
        onSuccess: () => {
          toast.success("Activity updated successfully.");
          onOpenChange(false);
        },
        onError: handleMutationError,
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit activity" : "Add activity"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update this activity's details."
              : "Create a one-off activity or event for this park. You can manage participants afterwards."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {showParkField && (
            <div className="space-y-1.5">
              <Label htmlFor="activity-park">Park</Label>
              <Select
                value={selectedParkId}
                onValueChange={handleParkChange}
                disabled={isPending || isLoadingParks}
              >
                <SelectTrigger id="activity-park" className="w-full" aria-invalid={!!parkError}>
                  <SelectValue placeholder="Select a park">
                    {(value: string | null) => {
                      const match = parks.find((p) => p._id === value);
                      return match ? `${match.city.name} / ${match.name}` : "Select a park";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {parks.map((p) => (
                    <SelectItem key={p._id} value={p._id}>
                      {p.city.name} / {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {parkError && <p className="text-xs text-destructive">{parkError}</p>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="activity-name">Activity name</Label>
              <Input
                id="activity-name"
                placeholder="Swimming"
                disabled={isPending}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="activity-type">Activity type</Label>
              <Controller
                control={control}
                name="activityType"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={isPending}>
                    <SelectTrigger id="activity-type" className="w-full">
                      <SelectValue placeholder="Select type">
                        {(value: string | null) =>
                          value ? ACTIVITY_TYPE_LABELS[value as ActivityType] : "Select type"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIVITY_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {ACTIVITY_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.activityType && (
                <p className="text-xs text-destructive">{errors.activityType.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-date">Date</Label>
            <Input
              id="activity-date"
              type="date"
              disabled={isPending}
              aria-invalid={!!errors.date}
              {...register("date")}
            />
            {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="activity-start-time">
                Start time <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="activity-start-time" type="time" disabled={isPending} {...register("startTime")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="activity-end-time">
                End time <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="activity-end-time"
                type="time"
                disabled={isPending}
                aria-invalid={!!errors.endTime}
                {...register("endTime")}
              />
              {errors.endTime && <p className="text-xs text-destructive">{errors.endTime.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-location">
              Location <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="activity-location"
              placeholder="Defaults to the park's name — edit if it's happening elsewhere"
              disabled={isPending}
              aria-invalid={!!errors.location}
              {...register("location")}
            />
            {errors.location && <p className="text-xs text-destructive">{errors.location.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-description">
              Description <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="activity-description"
              placeholder="What this activity involves..."
              rows={2}
              disabled={isPending}
              aria-invalid={!!errors.description}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          {!isEdit && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Active on creation</p>
                <p className="text-xs text-muted-foreground">Inactive activities are hidden by default.</p>
              </div>
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} disabled={isPending} />
                )}
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create activity"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
