import { apiClient } from "@/lib/api-client";
import type {
  Class,
  ClassDate,
  CreateClassPayload,
  ListClassesParams,
  ListClassesResponse,
  UpdateClassPayload,
} from "@/types/class";

function buildQuery(params: ListClassesParams): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.park) searchParams.set("park", params.park);
  else if (params.city) searchParams.set("city", params.city);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const classesApi = {
  list: (params: ListClassesParams) =>
    apiClient.get<ListClassesResponse>(`/classes${buildQuery(params)}`),
  get: (id: string) => apiClient.get<{ class: Class }>(`/classes/${id}`),
  create: (payload: CreateClassPayload) =>
    apiClient.post<{ class: Class }>("/classes", payload),
  update: (id: string, payload: UpdateClassPayload) =>
    apiClient.patch<{ class: Class }>(`/classes/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ class: Class }>(`/classes/${id}/status`, { isActive }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/classes/${id}`),
  addDate: (classId: string, date: string) =>
    apiClient.post<{ dates: ClassDate[] }>(`/classes/${classId}/dates`, { date }),
  removeDate: (classId: string, dateId: string) =>
    apiClient.delete<{ dates: ClassDate[] }>(`/classes/${classId}/dates/${dateId}`),
};
