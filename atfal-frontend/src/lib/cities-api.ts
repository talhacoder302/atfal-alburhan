import { apiClient } from "@/lib/api-client";
import type {
  City,
  CreateCityPayload,
  ListCitiesParams,
  ListCitiesResponse,
  UpdateCityPayload,
} from "@/types/city";

function buildQuery(params: ListCitiesParams): string {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params.sortOrder) searchParams.set("sortOrder", params.sortOrder);

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const citiesApi = {
  list: (params: ListCitiesParams) => apiClient.get<ListCitiesResponse>(`/cities${buildQuery(params)}`),
  get: (id: string) => apiClient.get<{ city: City }>(`/cities/${id}`),
  create: (payload: CreateCityPayload) => apiClient.post<{ city: City }>("/cities", payload),
  update: (id: string, payload: UpdateCityPayload) =>
    apiClient.patch<{ city: City }>(`/cities/${id}`, payload),
  setStatus: (id: string, isActive: boolean) =>
    apiClient.patch<{ city: City }>(`/cities/${id}/status`, { isActive }),
  remove: (id: string) => apiClient.delete<Record<string, never>>(`/cities/${id}`),
};
