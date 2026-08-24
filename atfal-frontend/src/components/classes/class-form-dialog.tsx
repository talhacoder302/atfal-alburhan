"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2, MapPin } from "lucide-react";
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
import { ClassDatesSection } from "@/components/classes/class-dates-section";
import { ApiError } from "@/lib/api-client";
import { useCreateClass, useUpdateClass } from "@/hooks/use-classes";
import { usePark, useParksList } from "@/hooks/use-parks";
import type { Class } from "@/types/class";

const DEFAULT_START_TIME = "06:00";
const DEFAULT_END_TIME = "07:00";

const formSchema = z
  .object({
    name: z.string().min(2, "Class name must be at least 2 characters"),
    startTime: z.string().min(1, "Start time is required"),
    endTime: z.string().min(1, "End time is required"),
    description: z.string().max(500, "Description must be at most 500 characters").optional(),
    isActive: z.boolean(),
  })
  .refine((values) => !values.startTime || !values.endTime || values.endTime > values.startTime, {
    message: "End time must be after start time",
    path: ["endTime"],
  });

type FormValues = z.infer<typeof formSchema>;

type ClassFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classItem?: Class | null;
  /** When set, the class is created directly into this Park and the Park field is hidden. */
  parkId?: string;
};

const DEFAULT_VALUES: FormValues = {
  name: "",
  startTime: DEFAULT_START_TIME,
  endTime: DEFAULT_END_TIME,
  description: "",
  isActive: true,
};

export function ClassFormDialog({ open, onOpenChange, classItem, parkId }: ClassFormDialogProps) {
  const createMutation = useCreateClass();
  const updateMutation = useUpdateClass();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [selectedParkId, setSelectedParkId] = useState<string>("");
  const [parkError, setParkError] = useState<string | null>(null);
  // Once a brand-new class is created, the dialog stays open and switches
  // into "manage this class" mode (edit fields + scheduled dates) instead of
  // closing, so the admin can add dates right away without reopening it.
  const [createdClass, setCreatedClass] = useState<Class | null>(null);

  const activeClass = classItem ?? createdClass;
  const isEdit = !!activeClass;
  const showParkField = !isEdit && !parkId;

  // Re-seed everything whenever the dialog transitions from closed to open,
  // without doing it in an effect (adjust state during render, guarded by a
  // prev-open comparison, per this codebase's pattern).
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedParkId("");
    setParkError(null);
    setCreatedClass(null);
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

  const locationLabel = isEdit
    ? activeClass?.park.name
    : parkId
      ? fixedParkData?.park.name
      : parks.find((p) => p._id === selectedParkId)?.name;

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      classItem
        ? {
            name: classItem.name,
            startTime: classItem.startTime,
            endTime: classItem.endTime,
            description: classItem.description,
            isActive: classItem.isActive,
          }
        : DEFAULT_VALUES
    );
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, classItem, parkId]);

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
          park: targetPark,
          startTime: values.startTime,
          endTime: values.endTime,
          description: values.description?.trim() || undefined,
          isActive: values.isActive,
        },
        {
          onSuccess: (data) => {
            toast.success("Class created successfully. Add its scheduled dates below.");
            setCreatedClass(data.class);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    updateMutation.mutate(
      {
        id: activeClass!._id,
        payload: {
          name: values.name.trim(),
          startTime: values.startTime,
          endTime: values.endTime,
          description: values.description?.trim() ?? "",
        },
      },
      {
        onSuccess: () => {
          toast.success("Class updated successfully.");
        },
        onError: handleMutationError,
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit class" : "Add class"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update this class's details and manage its scheduled dates."
              : "Create a new recurring class for this park. It will be available to every group in this park."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {showParkField && (
            <div className="space-y-1.5">
              <Label htmlFor="class-park">Park</Label>
              <Select
                value={selectedParkId}
                onValueChange={handleParkChange}
                disabled={isPending || isLoadingParks}
              >
                <SelectTrigger id="class-park" className="w-full" aria-invalid={!!parkError}>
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

          <div className="space-y-1.5">
            <Label htmlFor="class-name">Class name</Label>
            <Input
              id="class-name"
              placeholder="Seeds of Emaan"
              disabled={isPending}
              aria-invalid={!!errors.name}
              {...register("name")}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="class-location">Location</Label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="class-location"
                className="pl-8"
                disabled
                value={locationLabel ?? ""}
                placeholder="Select a park to see its location"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Always the class&apos;s Park — not manually editable.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="class-start-time">Start time</Label>
              <Input
                id="class-start-time"
                type="time"
                disabled={isPending}
                aria-invalid={!!errors.startTime}
                {...register("startTime")}
              />
              {errors.startTime && (
                <p className="text-xs text-destructive">{errors.startTime.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="class-end-time">End time</Label>
              <Input
                id="class-end-time"
                type="time"
                disabled={isPending}
                aria-invalid={!!errors.endTime}
                {...register("endTime")}
              />
              {errors.endTime && <p className="text-xs text-destructive">{errors.endTime.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="class-description">
              Description <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="class-description"
              placeholder="What this class covers..."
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
                <p className="text-xs text-muted-foreground">Inactive classes are hidden by default.</p>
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

          {isEdit && <ClassDatesSection classId={activeClass!._id} />}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              {isEdit ? "Close" : "Cancel"}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create class"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
