"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { classesApi } from "@/lib/classes-api";
import type { CreateClassPayload, ListClassesParams, UpdateClassPayload } from "@/types/class";

export const CLASSES_QUERY_KEY = ["classes"] as const;

export function useClassesList(params: ListClassesParams) {
  return useQuery({
    queryKey: [...CLASSES_QUERY_KEY, params],
    queryFn: () => classesApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useClass(id: string | undefined) {
  return useQuery({
    queryKey: [...CLASSES_QUERY_KEY, "detail", id],
    queryFn: () => classesApi.get(id as string),
    enabled: !!id,
  });
}

function invalidateClasses(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY });
}

export function useCreateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateClassPayload) => classesApi.create(payload),
    onSuccess: () => invalidateClasses(queryClient),
  });
}

export function useUpdateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateClassPayload }) =>
      classesApi.update(id, payload),
    onSuccess: () => invalidateClasses(queryClient),
  });
}

export function useSetClassStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      classesApi.setStatus(id, isActive),
    onSuccess: () => invalidateClasses(queryClient),
  });
}

export function useDeleteClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => classesApi.remove(id),
    onSuccess: () => invalidateClasses(queryClient),
  });
}

export function useAddClassDate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ classId, date }: { classId: string; date: string }) =>
      classesApi.addDate(classId, date),
    onSuccess: () => invalidateClasses(queryClient),
  });
}

export function useRemoveClassDate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ classId, dateId }: { classId: string; dateId: string }) =>
      classesApi.removeDate(classId, dateId),
    onSuccess: () => invalidateClasses(queryClient),
  });
}
