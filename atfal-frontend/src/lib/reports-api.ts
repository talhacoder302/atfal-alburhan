import { apiClient, API_BASE_URL } from "@/lib/api-client";
import type {
  ListActivitiesReportParams,
  ListActivitiesReportResponse,
  ListAtfalReportParams,
  ListAtfalReportResponse,
  ListAttendanceReportParams,
  ListAttendanceReportResponse,
  MurabbiOption,
  ReportExportFormat,
} from "@/types/report";

function appendCommonParams(
  searchParams: URLSearchParams,
  params: {
    page?: number;
    limit?: number;
    search?: string;
    city?: string;
    park?: string;
    group?: string;
  }
) {
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.group) searchParams.set("group", params.group);
  else if (params.park) searchParams.set("park", params.park);
  else if (params.city) searchParams.set("city", params.city);
}

function buildAtfalQuery(params: ListAtfalReportParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  appendCommonParams(searchParams, params);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.murabbi) searchParams.set("murabbi", params.murabbi);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);
  return searchParams;
}

function buildAttendanceQuery(params: ListAttendanceReportParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  appendCommonParams(searchParams, params);
  if (params.class) searchParams.set("class", params.class);
  if (params.startDate) searchParams.set("startDate", params.startDate);
  if (params.endDate) searchParams.set("endDate", params.endDate);
  if (params.attendanceStatus && params.attendanceStatus !== "all") {
    searchParams.set("attendanceStatus", params.attendanceStatus);
  }
  return searchParams;
}

function buildActivitiesQuery(params: ListActivitiesReportParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  appendCommonParams(searchParams, params);
  if (params.activityType && params.activityType !== "all") searchParams.set("activityType", params.activityType);
  if (params.startDate) searchParams.set("startDate", params.startDate);
  if (params.endDate) searchParams.set("endDate", params.endDate);
  if (params.participantStatus && params.participantStatus !== "all") {
    searchParams.set("participantStatus", params.participantStatus);
  }
  return searchParams;
}

export const reportsApi = {
  listAtfal: (params: ListAtfalReportParams) =>
    apiClient.get<ListAtfalReportResponse>(`/reports/atfal?${buildAtfalQuery(params)}`),
  listAttendance: (params: ListAttendanceReportParams) =>
    apiClient.get<ListAttendanceReportResponse>(`/reports/attendance?${buildAttendanceQuery(params)}`),
  listActivities: (params: ListActivitiesReportParams) =>
    apiClient.get<ListActivitiesReportResponse>(`/reports/activities?${buildActivitiesQuery(params)}`),
  getMurabbiOptions: (params: { city?: string; park?: string; group?: string }) => {
    const searchParams = new URLSearchParams();
    appendCommonParams(searchParams, params);
    return apiClient.get<{ murabbis: MurabbiOption[] }>(`/reports/atfal/murabbi-options?${searchParams}`);
  },
};

const EXPORT_QUERY_BUILDERS = {
  atfal: buildAtfalQuery,
  attendance: buildAttendanceQuery,
  activities: buildActivitiesQuery,
} as const;

/** Builds the absolute export URL for a report — a plain top-level navigation
 * to this URL still carries the httpOnly auth cookie (sameSite: "lax"), and
 * the backend's Content-Disposition: attachment header makes the browser
 * download the file rather than navigate to it. */
export function buildReportExportUrl<K extends keyof typeof EXPORT_QUERY_BUILDERS>(
  report: K,
  params: Parameters<(typeof EXPORT_QUERY_BUILDERS)[K]>[0],
  format: ReportExportFormat
): string {
  const searchParams = EXPORT_QUERY_BUILDERS[report](params as never);
  searchParams.set("format", format);
  return `${API_BASE_URL}/reports/${report}/export?${searchParams}`;
}
