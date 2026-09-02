"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { FolderKanban, Loader2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { ApiError } from "@/lib/api-client";
import { useCreateGroup, useUpdateGroup } from "@/hooks/use-groups";
import type { Group } from "@/types/group";

const formSchema = z.object({
  name: z.string().min(2, "Group name must be at least 2 characters"),
  description: z.string().max(500, "Description must be at most 500 characters").optional(),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

type GroupFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group?: Group | null;
  /** When set, the group is created directly into this Park and the Park field is hidden. */
  parkId?: string;
};

const DEFAULT_VALUES: FormValues = { name: "", description: "", isActive: true };

export function GroupFormDialog({ open, onOpenChange, group, parkId }: GroupFormDialogProps) {
  const isEdit = !!group;
  const showParkField = !isEdit && !parkId;
  const createMutation = useCreateGroup();
  const updateMutation = useUpdateGroup();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);
  const [selectedPark, setSelectedPark] = useState<SelectablePark | null>(null);
  const [parkError, setParkError] = useState<string | null>(null);

  // Re-seed the picker whenever the dialog transitions from closed to open,
  // without doing it in an effect (adjust state during render, guarded by a
  // prev-open comparison, per this codebase's pattern).
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedCity(null);
    setSelectedPark(null);
    setParkError(null);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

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
      group
        ? { name: group.name, description: group.description, isActive: group.isActive }
        : DEFAULT_VALUES
    );
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, group]);

  const handleCityChange = (city: SelectableCity | null) => {
    setSelectedCity(city);
    setSelectedPark(null);
    setParkError(null);
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setSelectedPark(park);
    setParkError(null);
  };

  function handleMutationError(error: unknown) {
    if (error instanceof ApiError) {
      const message = error.errors?.length ? error.errors.join(" ") : error.message;
      if (error.errors?.some((e) => e.toLowerCase().includes("park"))) {
        setParkError(message);
      } else if (error.errors?.some((e) => e.toLowerCase().includes("name"))) {
        setError("name", { message });
      }
      toast.error(message);
      return;
    }
    toast.error("Something went wrong. Please try again.");
  }

  const onSubmit = (values: FormValues) => {
    if (!isEdit) {
      const targetPark = parkId ?? selectedPark?._id;
      if (!targetPark) {
        setParkError("Park is required.");
        return;
      }
      createMutation.mutate(
        {
          name: values.name.trim(),
          description: values.description?.trim() || undefined,
          park: targetPark,
          isActive: values.isActive,
        },
        {
          onSuccess: () => {
            toast.success("Group created successfully.");
            onOpenChange(false);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    updateMutation.mutate(
      {
        id: group!._id,
        payload: { name: values.name.trim(), description: values.description?.trim() ?? "" },
      },
      {
        onSuccess: () => {
          toast.success("Group updated successfully.");
          onOpenChange(false);
        },
        onError: handleMutationError,
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit group" : "Add group"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update this group's details."
              : parkId
                ? "Create a new group in this park."
                : "Create a new group — pick which City and Park it belongs to."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {showParkField && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="group-city">City</Label>
                <CitySelector id="group-city" value={selectedCity} onChange={handleCityChange} disabled={isPending} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="group-park">Park</Label>
                <ParkSelector
                  id="group-park"
                  value={selectedPark}
                  onChange={handleParkChange}
                  cityId={selectedCity?._id}
                  disabled={isPending}
                  ariaInvalid={!!parkError}
                />
                {parkError && <p className="text-xs text-destructive">{parkError}</p>}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="group-name">Group name</Label>
            <div className="relative">
              <FolderKanban className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="group-name"
                className="pl-8"
                placeholder="Morning Group"
                disabled={isPending}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </div>
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="group-description">
              Description <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="group-description"
              placeholder="What this group is for..."
              rows={3}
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
                <p className="text-xs text-muted-foreground">Inactive groups are hidden from pickers.</p>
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
              {isEdit ? "Save changes" : "Create group"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
