import type { PaginationMeta } from "@/types/city";
import type { User } from "@/types/auth";

export type GroupParkRef = {
  _id: string;
  name: string;
  isActive: boolean;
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
  /** Team fields — present when fetching a single group (getGroup), or a list
   * fetched with `includeTeam: true`. */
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
  city?: string;
  /** Batch-attach each group's current murabbi/muawins (two extra grouped
   * queries server-side) — off by default so the cascading selectors that
   * already call this list endpoint stay as light as before. */
  includeTeam?: boolean;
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
