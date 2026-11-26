"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { studentsApi } from "@/lib/students-api";
import { STUDENT_PROFILE_QUERY_KEY } from "@/hooks/use-student-profile";
import type { CreateStudentPayload, ListStudentsParams, UpdateStudentPayload } from "@/types/student";

export const STUDENTS_QUERY_KEY = ["students"] as const;

export function useStudentsList(params: ListStudentsParams) {
  return useQuery({
    queryKey: [...STUDENTS_QUERY_KEY, params],
    queryFn: () => studentsApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useStudent(id: string | undefined) {
  return useQuery({
    queryKey: [...STUDENTS_QUERY_KEY, "detail", id],
    queryFn: () => studentsApi.get(id as string),
    enabled: !!id,
  });
}

// A move affects two different `group`-filtered list queries (source and
// destination) at once, so every mutation just invalidates the whole students
// query space rather than trying to track which group-scoped lists changed.
function invalidateStudents(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: STUDENTS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: STUDENT_PROFILE_QUERY_KEY });
}

/** For flows outside these hooks (e.g. a bulk import) that change students. */
export function useInvalidateStudents() {
  const queryClient = useQueryClient();
  return () => invalidateStudents(queryClient);
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStudentPayload) => studentsApi.create(payload),
    onSuccess: () => invalidateStudents(queryClient),
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateStudentPayload }) =>
      studentsApi.update(id, payload),
    onSuccess: () => invalidateStudents(queryClient),
  });
}

export function useSetStudentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      studentsApi.setStatus(id, isActive),
    onSuccess: () => invalidateStudents(queryClient),
  });
}

export function useMoveStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, group }: { id: string; group: string }) => studentsApi.move(id, group),
    onSuccess: () => invalidateStudents(queryClient),
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => studentsApi.remove(id),
    onSuccess: () => invalidateStudents(queryClient),
  });
}
