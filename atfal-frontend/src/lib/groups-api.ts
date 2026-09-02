import { apiClient } from "@/lib/api-client";
import type {
  CreateGroupPayload,
  Group,
  GroupTeam,
  ListGroupsParams,
  ListGroupsResponse,
  UpdateGroupPayload,
} from "@/types/group";

function buildQuery(params: ListGroupsParams): string {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.park) searchParams.set("park", params.park);
  else if (params.city) searchParams.set("city", params.city);
  if (params.includeTeam) searchParams.set("includeTeam", "true");
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const groupsApi = {
  list: (params: ListGroupsParams) => apiClient.get<ListGroupsResponse>(`/groups${buildQuery(params)}`),
  get: (id: string) => apiClient.get<{ group: Group }>(`/groups/${id}`),
  create: (payload: CreateGroupPayload) => apiClient.post<{ group: Group }>("/groups", payload),
  update: (id: string, payload: UpdateGroupPayload) =>
    apiClient.patch<{ group: Group }>(`/groups/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ group: Group }>(`/groups/${id}/status`, { isActive }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/groups/${id}`),
  assignMurabbi: (groupId: string, userId: string) =>
    apiClient.put<GroupTeam>(`/groups/${groupId}/murabbi`, { userId }),
  removeMurabbi: (groupId: string) => apiClient.delete<GroupTeam>(`/groups/${groupId}/murabbi`),
  assignMuawin: (groupId: string, userId: string) =>
    apiClient.post<GroupTeam>(`/groups/${groupId}/muawin`, { userId }),
  removeMuawin: (groupId: string, userId: string) =>
    apiClient.delete<GroupTeam>(`/groups/${groupId}/muawin/${userId}`),
};
