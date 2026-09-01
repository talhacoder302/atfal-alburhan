import { apiClient } from "@/lib/api-client";
import type {
  Activity,
  ActivityParticipant,
  AddParticipantsPayload,
  CreateActivityPayload,
  EligibleAtfalResponse,
  GetEligibleAtfalParams,
  ListActivitiesParams,
  ListActivitiesResponse,
  ListParticipantsParams,
  ListParticipantsResponse,
  UpdateActivityPayload,
} from "@/types/activity";

function buildListQuery(params: ListActivitiesParams): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.activityType && params.activityType !== "all") searchParams.set("activityType", params.activityType);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.park) searchParams.set("park", params.park);
  else if (params.city) searchParams.set("city", params.city);
  if (params.when && params.when !== "all") searchParams.set("when", params.when);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

function buildEligibleQuery(params: GetEligibleAtfalParams): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.groups && params.groups.length) searchParams.set("groups", params.groups.join(","));
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

function buildParticipantsQuery(params: ListParticipantsParams): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.group) searchParams.set("group", params.group);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const activitiesApi = {
  list: (params: ListActivitiesParams) =>
    apiClient.get<ListActivitiesResponse>(`/activities${buildListQuery(params)}`),
  get: (id: string) => apiClient.get<{ activity: Activity }>(`/activities/${id}`),
  create: (payload: CreateActivityPayload) =>
    apiClient.post<{ activity: Activity }>("/activities", payload),
  update: (id: string, payload: UpdateActivityPayload) =>
    apiClient.patch<{ activity: Activity }>(`/activities/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ activity: Activity }>(`/activities/${id}/status`, { isActive }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/activities/${id}`),

  getEligibleAtfal: (activityId: string, params: GetEligibleAtfalParams) =>
    apiClient.get<EligibleAtfalResponse>(`/activities/${activityId}/eligible-atfal${buildEligibleQuery(params)}`),
  listParticipants: (activityId: string, params: ListParticipantsParams) =>
    apiClient.get<ListParticipantsResponse>(`/activities/${activityId}/participants${buildParticipantsQuery(params)}`),
  addParticipants: (activityId: string, payload: AddParticipantsPayload) =>
    apiClient.post<ListParticipantsResponse>(`/activities/${activityId}/participants`, payload),
  removeParticipant: (activityId: string, studentId: string) =>
    apiClient.delete<Record<string, never>>(`/activities/${activityId}/participants/${studentId}`),
  updateParticipantStatus: (activityId: string, studentId: string, status: string) =>
    apiClient.patch<{ participant: ActivityParticipant }>(
      `/activities/${activityId}/participants/${studentId}/status`,
      { status }
    ),
};
