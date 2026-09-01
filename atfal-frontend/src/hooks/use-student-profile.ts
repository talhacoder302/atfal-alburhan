"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { studentProfileApi } from "@/lib/student-profile-api";
import type { ListStudentActivitiesParams } from "@/types/student-profile";

export const STUDENT_PROFILE_QUERY_KEY = ["student-profile"] as const;

export function useStudentProfile(id: string | undefined) {
  return useQuery({
    queryKey: [...STUDENT_PROFILE_QUERY_KEY, "profile", id],
    queryFn: () => studentProfileApi.getProfile(id as string),
    enabled: !!id,
  });
}

export function useStudentActivities(id: string | undefined, params: ListStudentActivitiesParams) {
  return useQuery({
    queryKey: [...STUDENT_PROFILE_QUERY_KEY, "activities", id, params],
    queryFn: () => studentProfileApi.getActivities(id as string, params),
    enabled: !!id,
    placeholderData: keepPreviousData,
  });
}

export function useStudentGroupHistory(id: string | undefined) {
  return useQuery({
    queryKey: [...STUDENT_PROFILE_QUERY_KEY, "group-history", id],
    queryFn: () => studentProfileApi.getGroupHistory(id as string),
    enabled: !!id,
  });
}
