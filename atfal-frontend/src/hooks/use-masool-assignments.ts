"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { masoolApi } from "@/lib/masool-api";

export const MASOOL_QUERY_KEY = ["masool-assignments"] as const;

export function useAssignedCities(userId: string | undefined) {
  return useQuery({
    queryKey: [...MASOOL_QUERY_KEY, userId],
    queryFn: () => masoolApi.listAssignedCities(userId as string),
    enabled: !!userId,
  });
}

export function useAssignCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, city }: { userId: string; city: string }) => masoolApi.assignCity(userId, city),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [...MASOOL_QUERY_KEY, variables.userId] });
    },
  });
}

export function useRemoveCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, cityId }: { userId: string; cityId: string }) => masoolApi.removeCity(userId, cityId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [...MASOOL_QUERY_KEY, variables.userId] });
    },
  });
}
