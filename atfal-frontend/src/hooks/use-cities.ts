"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { citiesApi } from "@/lib/cities-api";
import type { CreateCityPayload, ListCitiesParams, UpdateCityPayload } from "@/types/city";

export const CITIES_QUERY_KEY = ["cities"] as const;

export function useCitiesList(params: ListCitiesParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...CITIES_QUERY_KEY, params],
    queryFn: () => citiesApi.list(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  });
}

export function useCity(id: string | undefined) {
  return useQuery({
    queryKey: [...CITIES_QUERY_KEY, "detail", id],
    queryFn: () => citiesApi.get(id as string),
    enabled: !!id,
  });
}

export function useCreateCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCityPayload) => citiesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CITIES_QUERY_KEY });
    },
  });
}

export function useUpdateCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCityPayload }) =>
      citiesApi.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CITIES_QUERY_KEY });
    },
  });
}

export function useSetCityStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      citiesApi.setStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CITIES_QUERY_KEY });
    },
  });
}

export function useDeleteCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => citiesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CITIES_QUERY_KEY });
    },
  });
}
