"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/lib/reports-api";
import type {
  ListActivitiesReportParams,
  ListAtfalReportParams,
  ListAttendanceReportParams,
} from "@/types/report";

export const REPORTS_QUERY_KEY = ["reports"] as const;

export function useAtfalReport(params: ListAtfalReportParams) {
  return useQuery({
    queryKey: [...REPORTS_QUERY_KEY, "atfal", params],
    queryFn: () => reportsApi.listAtfal(params),
    placeholderData: keepPreviousData,
  });
}

export function useAttendanceReport(params: ListAttendanceReportParams) {
  return useQuery({
    queryKey: [...REPORTS_QUERY_KEY, "attendance", params],
    queryFn: () => reportsApi.listAttendance(params),
    placeholderData: keepPreviousData,
  });
}

export function useActivitiesReport(params: ListActivitiesReportParams) {
  return useQuery({
    queryKey: [...REPORTS_QUERY_KEY, "activities", params],
    queryFn: () => reportsApi.listActivities(params),
    placeholderData: keepPreviousData,
  });
}

export function useMurabbiOptions(params: { city?: string; park?: string; group?: string }) {
  return useQuery({
    queryKey: [...REPORTS_QUERY_KEY, "murabbi-options", params],
    queryFn: () => reportsApi.getMurabbiOptions(params),
    placeholderData: keepPreviousData,
  });
}
