import { apiClient } from "@/lib/api-client";
import type { ListAssignedParksResponse } from "@/types/park-admin";

export const parkAdminApi = {
  listAssignedParks: (userId: string) =>
    apiClient.get<ListAssignedParksResponse>(`/users/${userId}/parks`),
  assignPark: (userId: string, park: string) =>
    apiClient.put<ListAssignedParksResponse>(`/users/${userId}/parks`, { park }),
  removePark: (userId: string, parkId: string) =>
    apiClient.delete<ListAssignedParksResponse>(`/users/${userId}/parks/${parkId}`),
};
