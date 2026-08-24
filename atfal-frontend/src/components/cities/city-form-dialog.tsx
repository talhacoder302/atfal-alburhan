"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Building2, Loader2 } from "lucide-react";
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
import { ApiError } from "@/lib/api-client";
import { useCreateCity, useUpdateCity } from "@/hooks/use-cities";
import type { City } from "@/types/city";

const formSchema = z.object({
  name: z.string().min(2, "City name must be at least 2 characters"),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

type CityFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  city?: City | null;
};

const DEFAULT_VALUES: FormValues = { name: "", isActive: true };

export function CityFormDialog({ open, onOpenChange, city }: CityFormDialogProps) {
  const isEdit = !!city;
  const createMutation = useCreateCity();
  const updateMutation = useUpdateCity();
  const isPending = createMutation.isPending || updateMutation.isPending;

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
    reset(city ? { name: city.name, isActive: city.isActive } : DEFAULT_VALUES);
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, city]);

  function handleMutationError(error: unknown) {
    if (error instanceof ApiError) {
      const message = error.errors?.length ? error.errors.join(" ") : error.message;
      if (error.errors?.some((e) => e.toLowerCase().includes("name"))) {
        setError("name", { message });
      }
      toast.error(message);
      return;
    }
    toast.error("Something went wrong. Please try again.");
  }

  const onSubmit = (values: FormValues) => {
    if (!isEdit) {
      createMutation.mutate(
        { name: values.name.trim(), isActive: values.isActive },
        {
          onSuccess: () => {
            toast.success("City created successfully.");
            onOpenChange(false);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    updateMutation.mutate(
      { id: city!._id, payload: { name: values.name.trim() } },
      {
        onSuccess: () => {
          toast.success("City updated successfully.");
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
          <DialogTitle>{isEdit ? "Edit city" : "Add city"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update this city's name." : "Create a new city to organize parks under."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="city-name">City name</Label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="city-name"
                className="pl-8"
                placeholder="Makkah"
                disabled={isPending}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </div>
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          {!isEdit && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Active on creation</p>
                <p className="text-xs text-muted-foreground">Inactive cities are hidden from pickers.</p>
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
              {isEdit ? "Save changes" : "Create city"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
