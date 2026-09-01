"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CITIES_QUERY_KEY } from "@/hooks/use-cities";
import { parksApi } from "@/lib/parks-api";
import type { CreateParkPayload, ListParksParams, UpdateParkPayload } from "@/types/park";

export const PARKS_QUERY_KEY = ["parks"] as const;

export function useParksList(params: ListParksParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...PARKS_QUERY_KEY, params],
    queryFn: () => parksApi.list(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  });
}

export function usePark(id: string | undefined) {
  return useQuery({
    queryKey: [...PARKS_QUERY_KEY, "detail", id],
    queryFn: () => parksApi.get(id as string),
    enabled: !!id,
  });
}

function invalidateParksAndCities(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: PARKS_QUERY_KEY });
  // Park counts are shown on both the cities list and a city's detail view.
  queryClient.invalidateQueries({ queryKey: CITIES_QUERY_KEY });
}

export function useCreatePark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateParkPayload) => parksApi.create(payload),
    onSuccess: () => invalidateParksAndCities(queryClient),
  });
}

export function useUpdatePark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateParkPayload }) =>
      parksApi.update(id, payload),
    onSuccess: () => invalidateParksAndCities(queryClient),
  });
}

export function useSetParkStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      parksApi.setStatus(id, isActive),
    onSuccess: () => invalidateParksAndCities(queryClient),
  });
}

export function useDeletePark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => parksApi.remove(id),
    onSuccess: () => invalidateParksAndCities(queryClient),
  });
}
