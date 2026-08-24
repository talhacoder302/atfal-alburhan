export type City = {
  _id: string;
  name: string;
  isActive: boolean;
  parksCount: number;
  activeParksCount: number;
  createdAt: string;
  updatedAt: string;
};

export type CitiesStatusFilter = "all" | "active" | "inactive";

export type ListCitiesParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: CitiesStatusFilter;
  sortBy?: "name" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListCitiesResponse = {
  cities: City[];
  pagination: PaginationMeta;
};

export type CreateCityPayload = {
  name: string;
  isActive?: boolean;
};

export type UpdateCityPayload = {
  name?: string;
};
