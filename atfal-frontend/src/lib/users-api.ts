import { apiClient } from "@/lib/api-client";
import type {
  CreateUserPayload,
  ListUsersParams,
  ListUsersResponse,
  UpdateUserPayload,
  User,
} from "@/types/user";

function buildQuery(params: ListUsersParams): string {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.role && params.role !== "all") searchParams.set("role", params.role);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const usersApi = {
  list: (params: ListUsersParams) => apiClient.get<ListUsersResponse>(`/users${buildQuery(params)}`),
  get: (id: string) => apiClient.get<{ user: User }>(`/users/${id}`),
  create: (payload: CreateUserPayload) => apiClient.post<{ user: User }>("/users", payload),
  update: (id: string, payload: UpdateUserPayload) =>
    apiClient.patch<{ user: User }>(`/users/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ user: User }>(`/users/${id}/status`, { isActive }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/users/${id}`),
};
