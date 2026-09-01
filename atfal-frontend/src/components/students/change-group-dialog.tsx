"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Trees } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { GroupSelector, type SelectableGroup } from "@/components/shared/group-selector";
import { useMoveStudent } from "@/hooks/use-students";
import { useStableValue } from "@/hooks/use-stable-value";
import { ApiError } from "@/lib/api-client";
import type { StudentGroupRef } from "@/types/student";

type MovableStudent = {
  _id: string;
  name: string;
  group: StudentGroupRef;
};

type ChangeGroupDialogProps = {
  student: MovableStudent | null;
  onOpenChange: (open: boolean) => void;
};

export function ChangeGroupDialog({ student, onOpenChange }: ChangeGroupDialogProps) {
  const displayStudent = useStableValue(student);
  const currentGroup = displayStudent?.group;

  const [selectedCity, setSelectedCity] = useState<SelectableCity | null>(null);
  const [selectedPark, setSelectedPark] = useState<SelectablePark | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<SelectableGroup | null>(null);
  const moveMutation = useMoveStudent();

  // Reset the cascade on the closed-to-open transition (dialog stays mounted
  // for its close animation), adjusting state during render per this
  // codebase's pattern rather than in an effect.
  const [wasOpen, setWasOpen] = useState(false);
  const open = !!student;
  if (open && !wasOpen) {
    setWasOpen(true);
    setSelectedCity(null);
    setSelectedPark(null);
    setSelectedGroup(null);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const handleCityChange = (city: SelectableCity | null) => {
    setSelectedCity(city);
    setSelectedPark(null);
    setSelectedGroup(null);
  };

  const handleParkChange = (park: SelectablePark | null) => {
    setSelectedPark(park);
    setSelectedGroup(null);
  };

  const handleConfirm = () => {
    if (!displayStudent || !selectedGroup) return;
    moveMutation.mutate(
      { id: displayStudent._id, group: selectedGroup._id },
      {
        onSuccess: () => {
          toast.success(`${displayStudent.name} moved to ${selectedGroup.name}.`);
          onOpenChange(false);
        },
        onError: (error) => {
          const message =
            error instanceof ApiError
              ? error.errors?.length
                ? error.errors.join(" ")
                : error.message
              : "Something went wrong. Please try again.";
          toast.error(message);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change group</DialogTitle>
          <DialogDescription>
            Move {displayStudent?.name} to a different group. Their historical attendance and activity records
            stay attached to them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>City</Label>
            <CitySelector value={selectedCity} onChange={handleCityChange} />
          </div>

          <div className="space-y-1.5">
            <Label>Park</Label>
            <ParkSelector value={selectedPark} onChange={handleParkChange} cityId={selectedCity?._id} />
          </div>

          <div className="space-y-1.5">
            <Label>Group</Label>
            <GroupSelector
              value={selectedGroup}
              onChange={setSelectedGroup}
              parkId={selectedPark?._id}
              excludeGroupId={currentGroup?._id}
            />
          </div>
        </div>

        {selectedGroup && selectedPark && (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground uppercase">Current</span>
              <Trees className="size-3.5 text-muted-foreground" />
              <span>{currentGroup?.park?.name ?? "—"}</span>
              <ArrowRight className="size-3 text-muted-foreground" />
              <span className="font-medium">{currentGroup?.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-xs font-medium text-brand uppercase">New</span>
              <Trees className="size-3.5 text-brand" />
              <span>{selectedPark.name}</span>
              <ArrowRight className="size-3 text-brand" />
              <span className="font-medium text-brand">{selectedGroup.name}</span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={moveMutation.isPending}>
            Cancel
          </Button>
          <Button type="button" disabled={!selectedGroup || moveMutation.isPending} onClick={handleConfirm}>
            {moveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
            Confirm move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
