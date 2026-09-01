"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { analyticsApi } from "@/lib/analytics-api";
import type { AnalyticsDateRangeParams } from "@/types/analytics";

export const ANALYTICS_QUERY_KEY = ["analytics"] as const;

export function useOverviewAnalytics(range: AnalyticsDateRangeParams) {
  return useQuery({
    queryKey: [...ANALYTICS_QUERY_KEY, "overview", range],
    queryFn: () => analyticsApi.getOverview(range),
    placeholderData: keepPreviousData,
  });
}

export function useStudentAnalytics(studentId: string | undefined, range: AnalyticsDateRangeParams) {
  return useQuery({
    queryKey: [...ANALYTICS_QUERY_KEY, "student", studentId, range],
    queryFn: () => analyticsApi.getStudentAnalytics(studentId as string, range),
    enabled: !!studentId,
    placeholderData: keepPreviousData,
  });
}

export function useGroupAnalytics(groupId: string | undefined, range: AnalyticsDateRangeParams) {
  return useQuery({
    queryKey: [...ANALYTICS_QUERY_KEY, "group", groupId, range],
    queryFn: () => analyticsApi.getGroupAnalytics(groupId as string, range),
    enabled: !!groupId,
    placeholderData: keepPreviousData,
  });
}

export function useParkAnalytics(parkId: string | undefined, range: AnalyticsDateRangeParams) {
  return useQuery({
    queryKey: [...ANALYTICS_QUERY_KEY, "park", parkId, range],
    queryFn: () => analyticsApi.getParkAnalytics(parkId as string, range),
    enabled: !!parkId,
    placeholderData: keepPreviousData,
  });
}
