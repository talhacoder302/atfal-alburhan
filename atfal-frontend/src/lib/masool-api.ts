import { apiClient } from "@/lib/api-client";
import type { ListAssignedCitiesResponse } from "@/types/masool";

export const masoolApi = {
  listAssignedCities: (userId: string) =>
    apiClient.get<ListAssignedCitiesResponse>(`/users/${userId}/cities`),
  assignCity: (userId: string, city: string) =>
    apiClient.put<ListAssignedCitiesResponse>(`/users/${userId}/cities`, { city }),
  removeCity: (userId: string, cityId: string) =>
    apiClient.delete<ListAssignedCitiesResponse>(`/users/${userId}/cities/${cityId}`),
};
