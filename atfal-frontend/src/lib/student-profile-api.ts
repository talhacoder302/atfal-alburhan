import { apiClient } from "@/lib/api-client";
import type {
  ListStudentActivitiesParams,
  StudentActivitiesResponse,
  StudentGroupHistoryResponse,
  StudentProfile,
} from "@/types/student-profile";

function buildActivitiesQuery(params: ListStudentActivitiesParams): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const studentProfileApi = {
  getProfile: (id: string) => apiClient.get<StudentProfile>(`/students/${id}/profile`),
  getActivities: (id: string, params: ListStudentActivitiesParams) =>
    apiClient.get<StudentActivitiesResponse>(`/students/${id}/activities${buildActivitiesQuery(params)}`),
  getGroupHistory: (id: string) =>
    apiClient.get<StudentGroupHistoryResponse>(`/students/${id}/group-history`),
};
