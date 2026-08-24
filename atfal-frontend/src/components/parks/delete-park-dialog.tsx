"use client";

import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ApiError } from "@/lib/api-client";
import { useDeletePark } from "@/hooks/use-parks";
import { useStableValue } from "@/hooks/use-stable-value";
import type { Park } from "@/types/park";

type DeleteParkDialogProps = {
  park: Park | null;
  onOpenChange: (open: boolean) => void;
};

export function DeleteParkDialog({ park, onOpenChange }: DeleteParkDialogProps) {
  const deleteMutation = useDeletePark();
  const displayPark = useStableValue(park);

  const handleConfirm = () => {
    if (!park) return;
    deleteMutation.mutate(park._id, {
      onSuccess: () => {
        toast.success("Park deleted successfully.");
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
        onOpenChange(false);
      },
    });
  };

  return (
    <AlertDialog open={!!park} onOpenChange={(open) => !open && onOpenChange(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2 />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete {displayPark?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove this park. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={handleConfirm}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && <Loader2 className="size-4 animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
