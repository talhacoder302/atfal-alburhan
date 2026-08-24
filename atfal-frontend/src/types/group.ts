import type { PaginationMeta } from "@/types/city";
import type { User } from "@/types/auth";

export type GroupParkRef = {
  _id: string;
  name: string;
  isActive: boolean;
  /** Only present when fetching a single group (getGroup), not in list responses. */
  city?: { _id: string; name: string };
};

export type Group = {
  _id: string;
  name: string;
  description: string;
  park: GroupParkRef;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  /** Team fields — only present when fetching a single group (getGroup). */
  murabbi?: User | null;
  muawins?: User[];
};

export type GroupsStatusFilter = "all" | "active" | "inactive";

export type ListGroupsParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: GroupsStatusFilter;
  park?: string;
  sortBy?: "name" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type ListGroupsResponse = {
  groups: Group[];
  pagination: PaginationMeta;
};

export type CreateGroupPayload = {
  name: string;
  description?: string;
  park: string;
  isActive?: boolean;
};

export type UpdateGroupPayload = {
  name?: string;
  description?: string;
};

export type GroupTeam = {
  murabbi: User | null;
  muawins: User[];
};
