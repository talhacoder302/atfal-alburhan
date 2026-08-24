import type { Role } from "@/lib/roles";
import type { User } from "@/types/auth";

export type { User };

export type UsersStatusFilter = "all" | "active" | "inactive";

export type ListUsersParams = {
  page?: number;
  limit?: number;
  search?: string;
  role?: Role | "all";
  status?: UsersStatusFilter;
  sortBy?: "name" | "email" | "role" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListUsersResponse = {
  users: User[];
  pagination: PaginationMeta;
};

export type CreateUserPayload = {
  name: string;
  email: string;
  password: string;
  role: Role;
  isActive?: boolean;
};

export type UpdateUserPayload = {
  name?: string;
  email?: string;
  password?: string;
  role?: Role;
};
