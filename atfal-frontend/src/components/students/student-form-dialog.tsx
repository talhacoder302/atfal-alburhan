"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2, Phone, User as UserIcon } from "lucide-react";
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
import { GENDER_LABELS, GENDERS } from "@/lib/gender";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { GroupSelector, type SelectableGroup } from "@/components/shared/group-selector";
import { useCreateStudent, useUpdateStudent } from "@/hooks/use-students";
import type { Student } from "@/types/student";

const formSchema = z.object({
  name: z.string().min(2, "Student name must be at least 2 characters"),
  fatherName: z.string().min(2, "Father's name must be at least 2 characters"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(GENDERS, { error: "Select a gender" }),
  contactNumber: z.string().min(7, "Contact number must be at least 7 characters"),
  address: z.string().max(500, "Address must be at most 500 characters").optional(),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

type StudentFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student?: Student | null;
  /** When set, the student is created directly into this group and the Park/Group fields are hidden. */
  groupId?: string;
};

const DEFAULT_VALUES: FormValues = {
  name: "",
  fatherName: "",
  dateOfBirth: "",
  gender: "MALE",
  contactNumber: "",
  address: "",
  isActive: true,
};

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export function StudentFormDialog({ open, onOpenChange, student, groupId }: StudentFormDialogProps) {
  const isEdit = !!student;
  const showGroupField = !isEdit && !groupId;
  const createMutation = useCreateStudent();
  const updateMutation = useUpdateStudent();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);
  const [selectedPark, setSelectedPark] = useState<SelectablePark | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<SelectableGroup | null>(null);
  const [groupError, setGroupError] = useState<string | null>(null);

  // Re-seed the Park/Group selection whenever the dialog transitions from
  // closed to open, without doing it in an effect (adjust state during
  // render, guarded by a prev-open comparison, per this codebase's pattern).
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedCity(null);
    setSelectedPark(null);
    setSelectedGroup(null);
    setGroupError(null);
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
    reset(student ? {
      name: student.name,
      fatherName: student.fatherName,
      dateOfBirth: student.dateOfBirth.slice(0, 10),
      gender: student.gender,
      contactNumber: student.contactNumber,
      address: student.address,
      isActive: student.isActive,
    } : DEFAULT_VALUES);
    createMutation.reset();
    updateMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student, groupId]);

  function handleMutationError(error: unknown) {
    if (error instanceof ApiError) {
      const message = error.errors?.length ? error.errors.join(" ") : error.message;
      if (error.errors?.some((e) => e.toLowerCase().includes("group"))) {
        setGroupError(message);
      } else if (error.errors?.some((e) => e.toLowerCase().includes("name"))) {
        setError("name", { message });
      }
      toast.error(message);
      return;
    }
    toast.error("Something went wrong. Please try again.");
  }

  const handleCityChange = (city: SelectableCity | null) => {
    setSelectedCity(city);
    setSelectedPark(null);
    setSelectedGroup(null);
    setGroupError(null);
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setSelectedPark(park);
    // Changing the park invalidates the previously selected group (it belongs
    // to the old park), so it must be cleared rather than left dangling.
    setSelectedGroup(null);
    setGroupError(null);
  };

  const handleGroupChange = (group: SelectableGroup | null) => {
    setSelectedGroup(group);
    setGroupError(null);
  };

  const onSubmit = (values: FormValues) => {
    if (!isEdit) {
      const targetGroup = groupId ?? selectedGroup?._id;
      if (!targetGroup) {
        setGroupError("Group is required.");
        return;
      }
      createMutation.mutate(
        {
          name: values.name.trim(),
          fatherName: values.fatherName.trim(),
          dateOfBirth: values.dateOfBirth,
          gender: values.gender,
          contactNumber: values.contactNumber.trim(),
          address: values.address?.trim() || undefined,
          group: targetGroup,
          isActive: values.isActive,
        },
        {
          onSuccess: () => {
            toast.success("Student created successfully.");
            onOpenChange(false);
          },
          onError: handleMutationError,
        }
      );
      return;
    }

    updateMutation.mutate(
      {
        id: student!._id,
        payload: {
          name: values.name.trim(),
          fatherName: values.fatherName.trim(),
          dateOfBirth: values.dateOfBirth,
          gender: values.gender,
          contactNumber: values.contactNumber.trim(),
          address: values.address?.trim() ?? "",
        },
      },
      {
        onSuccess: () => {
          toast.success("Student updated successfully.");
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
            <DialogTitle>{isEdit ? "Edit student" : "Add student"}</DialogTitle>
            <DialogDescription>
              {isEdit ? "Update this student's details." : "Register a new student (Atfal) into a group."}
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="student-name">Name</Label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="student-name"
                    className="pl-8"
                    placeholder="Ali Hassan"
                    disabled={isPending}
                    aria-invalid={!!errors.name}
                    {...register("name")}
                  />
                </div>
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="student-father-name">Father&apos;s name</Label>
                <Input
                  id="student-father-name"
                  placeholder="Hassan Ahmed"
                  disabled={isPending}
                  aria-invalid={!!errors.fatherName}
                  {...register("fatherName")}
                />
                {errors.fatherName && (
                  <p className="text-xs text-destructive">{errors.fatherName.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="student-dob">Date of birth</Label>
                <Input
                  id="student-dob"
                  type="date"
                  max={todayIsoDate()}
                  disabled={isPending}
                  aria-invalid={!!errors.dateOfBirth}
                  {...register("dateOfBirth")}
                />
                {errors.dateOfBirth && (
                  <p className="text-xs text-destructive">{errors.dateOfBirth.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="student-gender">Gender</Label>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange} disabled={isPending}>
                      <SelectTrigger id="student-gender" className="w-full">
                        <SelectValue placeholder="Select gender">
                          {(value: string | null) =>
                            value ? GENDER_LABELS[value as keyof typeof GENDER_LABELS] : "Select gender"
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {GENDERS.map((gender) => (
                          <SelectItem key={gender} value={gender}>
                            {GENDER_LABELS[gender]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.gender && <p className="text-xs text-destructive">{errors.gender.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-contact">Contact number</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="student-contact"
                  className="pl-8"
                  placeholder="03001234567"
                  disabled={isPending}
                  aria-invalid={!!errors.contactNumber}
                  {...register("contactNumber")}
                />
              </div>
              {errors.contactNumber && (
                <p className="text-xs text-destructive">{errors.contactNumber.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-address">
                Address <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="student-address"
                placeholder="House, street, area..."
                rows={2}
                disabled={isPending}
                aria-invalid={!!errors.address}
                {...register("address")}
              />
              {errors.address && <p className="text-xs text-destructive">{errors.address.message}</p>}
            </div>

            {showGroupField && (
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <CitySelector value={selectedCity} onChange={handleCityChange} disabled={isPending} />
                </div>

                <div className="space-y-1.5">
                  <Label>Park</Label>
                  <ParkSelector
                    value={selectedPark}
                    onChange={handleParkChange}
                    cityId={selectedCity?._id}
                    disabled={isPending}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Group</Label>
                  <GroupSelector
                    value={selectedGroup}
                    onChange={handleGroupChange}
                    parkId={selectedPark?._id}
                    disabled={isPending}
                    ariaInvalid={!!groupError}
                  />
                  {groupError && <p className="text-xs text-destructive">{groupError}</p>}
                </div>
              </div>
            )}

            {!isEdit && (
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">Active on creation</p>
                  <p className="text-xs text-muted-foreground">Inactive students are hidden by default.</p>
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
                {isEdit ? "Save changes" : "Create student"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
    </Dialog>
  );
}
