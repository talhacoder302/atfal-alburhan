export type ClassParkRef = {
  _id: string;
  name: string;
  isActive: boolean;
  city?: { _id: string; name: string };
};

export type ClassDate = {
  _id: string;
  date: string;
};

export type Class = {
  _id: string;
  name: string;
  park: ClassParkRef;
  startTime: string;
  endTime: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  /** Always present on list/detail responses. */
  datesCount?: number;
  /** Only present on a single-class detail fetch. */
  dates?: ClassDate[];
};

export type ClassesStatusFilter = "all" | "active" | "inactive";

export type ListClassesParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: ClassesStatusFilter;
  park?: string;
  city?: string;
  sortBy?: "name" | "startTime" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListClassesResponse = {
  classes: Class[];
  pagination: PaginationMeta;
};

export type CreateClassPayload = {
  name: string;
  park: string;
  startTime: string;
  endTime: string;
  description?: string;
  isActive?: boolean;
};

export type UpdateClassPayload = {
  name?: string;
  startTime?: string;
  endTime?: string;
  description?: string;
};
