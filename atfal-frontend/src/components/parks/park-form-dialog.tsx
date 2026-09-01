"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2, Trees } from "lucide-react";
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
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { useCreatePark, useUpdatePark } from "@/hooks/use-parks";
import { ApiError } from "@/lib/api-client";
import type { Park } from "@/types/park";

const formSchema = z.object({
  name: z.string().min(2, "Park name must be at least 2 characters"),
  city: z.string().min(1, "Select a city"),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

type ParkFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  park?: Park | null;
  /** Preselected city id — used when adding a park from within a city's detail page. */
  defaultCityId?: string;
};

export function ParkFormDialog({ open, onOpenChange, park, defaultCityId }: ParkFormDialogProps) {
  const isEdit = !!park;
  const createMutation = useCreatePark();
  const updateMutation = useUpdatePark();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);

  const defaultValues: FormValues = {
    name: "",
    city: defaultCityId ?? "",
    isActive: true,
  };

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  // Re-seed the City selector on the closed-to-open transition, without doing
  // it in an effect (adjust state during render, guarded by a prev-open
  // comparison, per this codebase's pattern).
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedCity(park ? { _id: park.city._id, name: park.city.name } : null);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    reset(
      park
        ? { name: park.name, city: park.city._id, isActive: park.isActive }
        : { name: "", city: defaultCityId ?? "", isActive: true }
    );
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, park, defaultCityId]);

  const handleCityChange = (city: SelectableCity | null) => {
    setSelectedCity(city);
    setValue("city", city?._id ?? "", { shouldValidate: true });
  };

  function handleMutationError(error: unknown) {
    if (error instanceof ApiError) {
      const message = error.errors?.length ? error.errors.join(" ") : error.message;
      if (error.errors?.some((e) => e.toLowerCase().includes("name"))) {
        setError("name", { message });
      } else if (error.errors?.some((e) => e.toLowerCase().includes("city"))) {
        setError("city", { message });
      }
      toast.error(message);
      return;
    }
    toast.error("Something went wrong. Please try again.");
  }

  const onSubmit = (values: FormValues) => {
    if (!isEdit) {
      createMutation.mutate(
        { name: values.name.trim(), city: values.city, isActive: values.isActive },
        {
          onSuccess: () => {
            toast.success("Park created successfully.");
            onOpenChange(false);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    updateMutation.mutate(
      { id: park!._id, payload: { name: values.name.trim(), city: values.city } },
      {
        onSuccess: () => {
          toast.success("Park updated successfully.");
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
          <DialogTitle>{isEdit ? "Edit park" : "Add park"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update this park's name or city." : "Create a new park under a city."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="park-name">Park name</Label>
            <div className="relative">
              <Trees className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="park-name"
                className="pl-8"
                placeholder="Central Park"
                disabled={isPending}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </div>
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="park-city">City</Label>
            <CitySelector
              id="park-city"
              value={selectedCity}
              onChange={handleCityChange}
              disabled={isPending}
              activeOnly={false}
              placeholder="Search city..."
              ariaInvalid={!!errors.city}
            />
            {errors.city && <p className="text-xs text-destructive">{errors.city.message}</p>}
          </div>

          {!isEdit && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Active on creation</p>
                <p className="text-xs text-muted-foreground">Inactive parks are hidden from pickers.</p>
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
              {isEdit ? "Save changes" : "Create park"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
