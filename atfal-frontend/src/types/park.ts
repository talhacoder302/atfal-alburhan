import type { PaginationMeta } from "@/types/city";

export type ParkCityRef = {
  _id: string;
  name: string;
  isActive: boolean;
};

export type Park = {
  _id: string;
  name: string;
  city: ParkCityRef;
  isActive: boolean;
  groupsCount: number;
  activeGroupsCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ParksStatusFilter = "all" | "active" | "inactive";

export type ListParksParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: ParksStatusFilter;
  city?: string;
  sortBy?: "name" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type ListParksResponse = {
  parks: Park[];
  pagination: PaginationMeta;
};

export type CreateParkPayload = {
  name: string;
  city: string;
  isActive?: boolean;
};

export type UpdateParkPayload = {
  name?: string;
  city?: string;
};
