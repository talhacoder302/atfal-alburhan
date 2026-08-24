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
import { useDeleteCity } from "@/hooks/use-cities";
import { useStableValue } from "@/hooks/use-stable-value";
import type { City } from "@/types/city";

type DeleteCityDialogProps = {
  city: City | null;
  onOpenChange: (open: boolean) => void;
};

export function DeleteCityDialog({ city, onOpenChange }: DeleteCityDialogProps) {
  const deleteMutation = useDeleteCity();
  const displayCity = useStableValue(city);

  const handleConfirm = () => {
    if (!city) return;
    deleteMutation.mutate(city._id, {
      onSuccess: () => {
        toast.success("City deleted successfully.");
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
    <AlertDialog open={!!city} onOpenChange={(open) => !open && onOpenChange(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2 />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete {displayCity?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove this city. Cities that still have parks assigned to
            them cannot be deleted.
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
