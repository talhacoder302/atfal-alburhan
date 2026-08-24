import { apiClient } from "@/lib/api-client";
import type {
  CreateParkPayload,
  ListParksParams,
  ListParksResponse,
  Park,
  UpdateParkPayload,
} from "@/types/park";

function buildQuery(params: ListParksParams): string {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.city) searchParams.set("city", params.city);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const parksApi = {
  list: (params: ListParksParams) => apiClient.get<ListParksResponse>(`/parks${buildQuery(params)}`),
  get: (id: string) => apiClient.get<{ park: Park }>(`/parks/${id}`),
  create: (payload: CreateParkPayload) => apiClient.post<{ park: Park }>("/parks", payload),
  update: (id: string, payload: UpdateParkPayload) =>
    apiClient.patch<{ park: Park }>(`/parks/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ park: Park }>(`/parks/${id}/status`, { isActive }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/parks/${id}`),
};
