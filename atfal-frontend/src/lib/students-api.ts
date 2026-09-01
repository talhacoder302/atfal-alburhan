import { apiClient } from "@/lib/api-client";
import type {
  CreateStudentPayload,
  ListStudentsParams,
  ListStudentsResponse,
  Student,
  UpdateStudentPayload,
} from "@/types/student";

function buildQuery(params: ListStudentsParams): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.group) searchParams.set("group", params.group);
  else if (params.park) searchParams.set("park", params.park);
  if (params.gender && params.gender !== "all") searchParams.set("gender", params.gender);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const studentsApi = {
  list: (params: ListStudentsParams) =>
    apiClient.get<ListStudentsResponse>(`/students${buildQuery(params)}`),
  get: (id: string) => apiClient.get<{ student: Student }>(`/students/${id}`),
  create: (payload: CreateStudentPayload) =>
    apiClient.post<{ student: Student }>("/students", payload),
  update: (id: string, payload: UpdateStudentPayload) =>
    apiClient.patch<{ student: Student }>(`/students/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ student: Student }>(`/students/${id}/status`, { isActive }),
  move: (id: string, group: string) =>
    apiClient.patch<{ student: Student }>(`/students/${id}/move`, { group }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/students/${id}`),
};
