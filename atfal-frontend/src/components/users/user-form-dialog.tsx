"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Mail, Search, Trees, User as UserIcon, X } from "lucide-react";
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
import { ApiError } from "@/lib/api-client";
import { ROLE_DOT_STYLES, ROLES, ROLE_LABELS } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { useCreateUser, useUpdateUser } from "@/hooks/use-users";
import { useAssignedParks, useAssignPark, useRemovePark } from "@/hooks/use-park-admin-assignments";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useParksList } from "@/hooks/use-parks";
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
};

const DEFAULT_VALUES: FormValues = {
  name: "",
  email: "",
  role: "MURABBI",
  isActive: true,
  password: "",
};

export function UserFormDialog({ open, onOpenChange, user }: UserFormDialogProps) {
  const isEdit = !!user;
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const [showPassword, setShowPassword] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setShowPassword(false);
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
        : DEFAULT_VALUES
    );
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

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
          onSuccess: () => {
            toast.success("User created successfully.");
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
      <DialogContent className="sm:max-w-md">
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
                placeholder="Jane Doe"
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
                placeholder="jane@atfalalburhan.com"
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

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const { data: parksData, isLoading: isLoadingParks } = useParksList({
    page: 1,
    limit: 20,
    status: "active",
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });
  const assignedIds = new Set(assignedParks.map((p) => p._id));
  const candidateParks = (parksData?.parks ?? []).filter((p) => !assignedIds.has(p._id));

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

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search parks to add"
          className="h-8 pl-8 text-xs"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
      </div>
      {searchInput && (
        <div className="max-h-32 space-y-0.5 overflow-y-auto rounded-md border bg-background p-1">
          {isLoadingParks ? (
            <div className="flex items-center justify-center py-3">
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            </div>
          ) : candidateParks.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">No matching parks.</p>
          ) : (
            candidateParks.map((park) => (
              <button
                key={park._id}
                type="button"
                disabled={assignMutation.isPending}
                onClick={() => {
                  assignMutation.mutate(
                    { userId, park: park._id },
                    { onSuccess: () => setSearchInput(""), onError: showError }
                  );
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-muted disabled:opacity-50"
              >
                <Trees className="size-3.5 text-muted-foreground" />
                {park.city.name} / {park.name}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
