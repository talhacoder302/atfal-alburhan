"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Building2, Eye, EyeOff, Loader2, Mail, Trees, User as UserIcon, X } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { ApiError } from "@/lib/api-client";
import { ROLE_DOT_STYLES, ROLES, ROLE_LABELS, type Role } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { useCreateUser, useUpdateUser } from "@/hooks/use-users";
import { useAssignedParks, useAssignPark, useRemovePark } from "@/hooks/use-park-admin-assignments";
import {
  MASOOL_QUERY_KEY,
  useAssignCity,
  useAssignedCities,
  useRemoveCity,
} from "@/hooks/use-masool-assignments";
import { PARK_ADMIN_QUERY_KEY } from "@/hooks/use-park-admin-assignments";
import { GROUPS_QUERY_KEY } from "@/hooks/use-groups";
import { useQueryClient } from "@tanstack/react-query";
import {
  EMPTY_NEW_USER_ASSIGNMENTS,
  NewUserAssignmentsField,
  applyNewUserAssignments,
  roleHasCreateAssignments,
  type NewUserAssignments,
} from "@/components/users/new-user-assignments";
import type { User } from "@/types/user";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  role: z.enum(ROLES, { error: "Select a role" }),
  isActive: z.boolean(),
  password: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

type UserFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: User | null;
  /** Role a new user's form starts on — defaults to MURABBI. */
  defaultRole?: Role;
};

const DEFAULT_VALUES: FormValues = {
  name: "",
  email: "",
  role: "MURABBI",
  isActive: true,
  password: "",
};

export function UserFormDialog({ open, onOpenChange, user, defaultRole }: UserFormDialogProps) {
  const isEdit = !!user;
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const [isAssigning, setIsAssigning] = useState(false);
  const isPending = createMutation.isPending || updateMutation.isPending || isAssigning;
  const [showPassword, setShowPassword] = useState(false);
  // Optional cities/parks/groups picked while *creating* a user — assigned
  // right after the user is created (each assignment needs the new user's id).
  const [newAssignments, setNewAssignments] = useState<NewUserAssignments>(EMPTY_NEW_USER_ASSIGNMENTS);
  const queryClient = useQueryClient();
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setShowPassword(false);
    setNewAssignments(EMPTY_NEW_USER_ASSIGNMENTS);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: DEFAULT_VALUES,
  });
  const watchedRole = watch("role");
  const watchedIsActive = watch("isActive");

  useEffect(() => {
    if (!open) return;
    reset(
      user
        ? {
            name: user.name,
            email: user.email,
            role: user.role as FormValues["role"],
            isActive: user.isActive,
            password: "",
          }
        : { ...DEFAULT_VALUES, role: defaultRole ?? DEFAULT_VALUES.role }
    );
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user, defaultRole]);

  function handleMutationError(error: unknown) {
    if (error instanceof ApiError) {
      const message = error.errors?.length ? error.errors.join(" ") : error.message;
      if (error.errors?.some((e) => e.toLowerCase().includes("email"))) {
        setError("email", { message });
      }
      toast.error(message);
      return;
    }
    toast.error("Something went wrong. Please try again.");
  }

  const onSubmit = (values: FormValues) => {
    if (!isEdit) {
      if (!values.password || values.password.length < 8) {
        setError("password", { message: "Password must be at least 8 characters" });
        return;
      }
      createMutation.mutate(
        {
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          role: values.role,
          isActive: values.isActive,
        },
        {
          onSuccess: async ({ user: created }) => {
            setIsAssigning(true);
            const outcome = await applyNewUserAssignments(values.role, created._id, newAssignments, {
              isActive: values.isActive,
            });
            setIsAssigning(false);

            if (outcome.assigned.length || outcome.failed.length) {
              queryClient.invalidateQueries({ queryKey: MASOOL_QUERY_KEY });
              queryClient.invalidateQueries({ queryKey: PARK_ADMIN_QUERY_KEY });
              queryClient.invalidateQueries({ queryKey: GROUPS_QUERY_KEY });
            }

            if (outcome.failed.length) {
              // The user exists either way — report what didn't attach so it
              // can be fixed later, rather than failing the whole create.
              toast.warning("User created, but some assignments failed.", {
                description: outcome.failed.map((f) => `${f.label}: ${f.reason}`).join("\n"),
                duration: 10000,
              });
            } else if (outcome.assigned.length) {
              toast.success(`User created and assigned to ${outcome.assigned.join(", ")}.`);
            } else {
              toast.success("User created successfully.");
            }
            onOpenChange(false);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    if (values.password && values.password.length > 0 && values.password.length < 8) {
      setError("password", { message: "Password must be at least 8 characters" });
      return;
    }

    updateMutation.mutate(
      {
        id: user!._id,
        payload: {
          name: values.name.trim(),
          email: values.email.trim(),
          role: values.role,
          ...(values.password ? { password: values.password } : {}),
        },
      },
      {
        onSuccess: () => {
          toast.success("User updated successfully.");
          onOpenChange(false);
        },
        onError: handleMutationError,
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Wider + scrollable: the optional City → Park → Group pickers can make the form tall. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit user" : "Add user"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update this user's details. Leave the password blank to keep it unchanged."
              : "Create a new application user and assign a role."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="user-name">Full name</Label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="user-name"
                className="pl-8"
                placeholder="Enter full name"
                disabled={isPending}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </div>
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="user-email"
                type="email"
                className="pl-8"
                placeholder="Enter email address"
                disabled={isPending}
                aria-invalid={!!errors.email}
                {...register("email")}
              />
            </div>
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-password">
              Password{" "}
              {isEdit && <span className="font-normal text-muted-foreground">(optional)</span>}
            </Label>
            <div className="relative">
              <Input
                id="user-password"
                type={showPassword ? "text" : "password"}
                placeholder={isEdit ? "Leave blank to keep current password" : "At least 8 characters"}
                className="px-3 pr-9"
                disabled={isPending}
                aria-invalid={!!errors.password}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-role">Role</Label>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={isPending}>
                  <SelectTrigger id="user-role" className="w-full">
                    <SelectValue placeholder="Select a role">
                      {(value: string | null) =>
                        value ? ROLE_LABELS[value as keyof typeof ROLE_LABELS] : "Select a role"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        <span className={cn("size-1.5 rounded-full", ROLE_DOT_STYLES[role])} />
                        {ROLE_LABELS[role]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
          </div>

          {isEdit && watchedRole === "PARK_ADMIN" && <ParkAssignmentSection userId={user!._id} />}
          {isEdit && watchedRole === "MASOOL" && <CityAssignmentSection userId={user!._id} />}

          {!isEdit && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Active on creation</p>
                <p className="text-xs text-muted-foreground">Inactive users cannot sign in.</p>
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

          {!isEdit && roleHasCreateAssignments(watchedRole) && (
            <NewUserAssignmentsField
              role={watchedRole}
              value={newAssignments}
              onChange={setNewAssignments}
              isActive={watchedIsActive}
              disabled={isPending}
            />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create user"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Only rendered while editing an existing PARK_ADMIN — a brand-new user has
 * no id yet to assign parks to. Changes here are saved immediately (their own
 * endpoints), independent of the surrounding form's Save button. */
function ParkAssignmentSection({ userId }: { userId: string }) {
  const { data, isLoading } = useAssignedParks(userId);
  const assignedParks = data?.parks ?? [];
  const assignMutation = useAssignPark();
  const removeMutation = useRemovePark();

  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);
  const [selectedPark, setSelectedPark] = useState<SelectablePark | null>(null);

  function showError(error: unknown) {
    const message =
      error instanceof ApiError
        ? error.errors?.length
          ? error.errors.join(" ")
          : error.message
        : "Something went wrong. Please try again.";
    toast.error(message);
  }

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-medium">Assigned parks</p>
      <p className="text-xs text-muted-foreground">
        This user can only access data within these parks.
      </p>

      {isLoading ? (
        <Skeleton className="h-8 w-full rounded-md" />
      ) : assignedParks.length === 0 ? (
        <p className="text-xs text-muted-foreground">No parks assigned yet.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {assignedParks.map((park) => (
            <span
              key={park._id}
              className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 py-1 pr-1 pl-2.5 text-xs font-medium text-brand"
            >
              <Trees className="size-3" />
              {park.city.name} / {park.name}
              <button
                type="button"
                disabled={removeMutation.isPending}
                onClick={() =>
                  removeMutation.mutate(
                    { userId, parkId: park._id },
                    { onError: showError }
                  )
                }
                className="rounded-full p-0.5 hover:bg-brand/20 disabled:opacity-50"
                aria-label={`Remove ${park.name}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-1.5">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">City</Label>
          <CitySelector value={selectedCity} onChange={(city) => { setSelectedCity(city); setSelectedPark(null); }} />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Park</Label>
          <ParkSelector
            value={selectedPark}
            onChange={setSelectedPark}
            cityId={selectedCity?._id}
            excludeParkIds={assignedParks.map((p) => p._id)}
          />
        </div>
        <Button
          type="button"
          size="sm"
          className="h-9"
          disabled={!selectedPark || assignMutation.isPending}
          onClick={() => {
            if (!selectedPark) return;
            assignMutation.mutate(
              { userId, park: selectedPark._id },
              {
                onSuccess: () => {
                  setSelectedCity(null);
                  setSelectedPark(null);
                },
                onError: showError,
              }
            );
          }}
        >
          {assignMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : "Add"}
        </Button>
      </div>
    </div>
  );
}

/** Masool counterpart of ParkAssignmentSection — only rendered while editing
 * an existing MASOOL. A Masool can view everything in these cities (all of
 * their parks), but change nothing. Saved immediately, like park assignments. */
function CityAssignmentSection({ userId }: { userId: string }) {
  const { data, isLoading } = useAssignedCities(userId);
  const assignedCities = data?.cities ?? [];
  const assignMutation = useAssignCity();
  const removeMutation = useRemoveCity();

  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);

  function showError(error: unknown) {
    const message =
      error instanceof ApiError
        ? error.errors?.length
          ? error.errors.join(" ")
          : error.message
        : "Something went wrong. Please try again.";
    toast.error(message);
  }

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-medium">Assigned cities</p>
      <p className="text-xs text-muted-foreground">
        This user can view all parks and data in these cities. They cannot make changes.
      </p>

      {isLoading ? (
        <Skeleton className="h-8 w-full rounded-md" />
      ) : assignedCities.length === 0 ? (
        <p className="text-xs text-muted-foreground">No cities assigned yet.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {assignedCities.map((city) => (
            <span
              key={city._id}
              className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 py-1 pr-1 pl-2.5 text-xs font-medium text-brand"
            >
              <Building2 className="size-3" />
              {city.name}
              <button
                type="button"
                disabled={removeMutation.isPending}
                onClick={() => removeMutation.mutate({ userId, cityId: city._id }, { onError: showError })}
                className="rounded-full p-0.5 hover:bg-brand/20 disabled:opacity-50"
                aria-label={`Remove ${city.name}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[1fr_auto] items-end gap-1.5">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">City</Label>
          <CitySelector value={selectedCity} onChange={setSelectedCity} />
        </div>
        <Button
          type="button"
          size="sm"
          className="h-9"
          disabled={!selectedCity || assignMutation.isPending}
          onClick={() => {
            if (!selectedCity) return;
            assignMutation.mutate(
              { userId, city: selectedCity._id },
              { onSuccess: () => setSelectedCity(null), onError: showError }
            );
          }}
        >
          {assignMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : "Add"}
        </Button>
      </div>
    </div>
  );
}
