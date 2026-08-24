"use client";

import { useEffect } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCitiesList } from "@/hooks/use-cities";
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

  const { data: citiesData, isLoading: isLoadingCities } = useCitiesList({
    page: 1,
    limit: 100,
    status: "all",
    sortBy: "name",
    sortOrder: "asc",
  });
  const cities = citiesData?.cities ?? [];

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
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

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
            <Controller
              control={control}
              name="city"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending || isLoadingCities}
                >
                  <SelectTrigger id="park-city" className="w-full">
                    <SelectValue placeholder="Select a city">
                      {(value: string | null) =>
                        cities.find((c) => c._id === value)?.name ?? "Select a city"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((c) => (
                      <SelectItem key={c._id} value={c._id}>
                        {c.name}
                        {!c.isActive && <span className="text-muted-foreground">(Inactive)</span>}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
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
