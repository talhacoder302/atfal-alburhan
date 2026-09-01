import { apiClient } from "@/lib/api-client";
import type {
  AnalyticsDateRangeParams,
  GroupAnalytics,
  OverviewAnalytics,
  ParkAnalytics,
  StudentAnalytics,
} from "@/types/analytics";

function buildQuery(params: AnalyticsDateRangeParams): string {
  const searchParams = new URLSearchParams();
  if (params.startDate) searchParams.set("startDate", params.startDate);
  if (params.endDate) searchParams.set("endDate", params.endDate);
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const analyticsApi = {
  getOverview: (params: AnalyticsDateRangeParams) =>
    apiClient.get<OverviewAnalytics>(`/analytics/overview${buildQuery(params)}`),
  getStudentAnalytics: (studentId: string, params: AnalyticsDateRangeParams) =>
    apiClient.get<StudentAnalytics>(`/analytics/students/${studentId}${buildQuery(params)}`),
  getGroupAnalytics: (groupId: string, params: AnalyticsDateRangeParams) =>
    apiClient.get<GroupAnalytics>(`/analytics/groups/${groupId}${buildQuery(params)}`),
  getParkAnalytics: (parkId: string, params: AnalyticsDateRangeParams) =>
    apiClient.get<ParkAnalytics>(`/analytics/parks/${parkId}${buildQuery(params)}`),
};
