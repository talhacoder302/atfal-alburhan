"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parkAdminApi } from "@/lib/park-admin-api";

export const PARK_ADMIN_QUERY_KEY = ["park-admin-assignments"] as const;

export function useAssignedParks(userId: string | undefined) {
  return useQuery({
    queryKey: [...PARK_ADMIN_QUERY_KEY, userId],
    queryFn: () => parkAdminApi.listAssignedParks(userId as string),
    enabled: !!userId,
  });
}

export function useAssignPark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, park }: { userId: string; park: string }) => parkAdminApi.assignPark(userId, park),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [...PARK_ADMIN_QUERY_KEY, variables.userId] });
    },
  });
}

export function useRemovePark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, parkId }: { userId: string; parkId: string }) => parkAdminApi.removePark(userId, parkId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [...PARK_ADMIN_QUERY_KEY, variables.userId] });
    },
  });
}
