"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PARKS_QUERY_KEY } from "@/hooks/use-parks";
import { groupsApi } from "@/lib/groups-api";
import type { CreateGroupPayload, ListGroupsParams, UpdateGroupPayload } from "@/types/group";

export const GROUPS_QUERY_KEY = ["groups"] as const;

export function useGroupsList(params: ListGroupsParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...GROUPS_QUERY_KEY, params],
    queryFn: () => groupsApi.list(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  });
}

export function useGroup(id: string | undefined) {
  return useQuery({
    queryKey: [...GROUPS_QUERY_KEY, "detail", id],
    queryFn: () => groupsApi.get(id as string),
    enabled: !!id,
  });
}

function invalidateGroupsAndParks(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: GROUPS_QUERY_KEY });
  // A park's groupsCount (shown on the park detail header) depends on group data.
  queryClient.invalidateQueries({ queryKey: PARKS_QUERY_KEY });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateGroupPayload) => groupsApi.create(payload),
    onSuccess: () => invalidateGroupsAndParks(queryClient),
  });
}

export function useUpdateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateGroupPayload }) =>
      groupsApi.update(id, payload),
    onSuccess: () => invalidateGroupsAndParks(queryClient),
  });
}

export function useSetGroupStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      groupsApi.setStatus(id, isActive),
    onSuccess: () => invalidateGroupsAndParks(queryClient),
  });
}

export function useDeleteGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => groupsApi.remove(id),
    onSuccess: () => invalidateGroupsAndParks(queryClient),
  });
}

// A Muawin's move between Murabbis/groups can affect more than one group's team
// data, so team mutations invalidate every cached group detail broadly rather
// than trying to track which specific group(s) changed.
function invalidateAllGroupDetails(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: [...GROUPS_QUERY_KEY, "detail"] });
}

export function useAssignMurabbi() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, userId }: { groupId: string; userId: string }) =>
      groupsApi.assignMurabbi(groupId, userId),
    onSuccess: () => invalidateAllGroupDetails(queryClient),
  });
}

export function useRemoveMurabbi() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupId: string) => groupsApi.removeMurabbi(groupId),
    onSuccess: () => invalidateAllGroupDetails(queryClient),
  });
}

export function useAssignMuawin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, userId }: { groupId: string; userId: string }) =>
      groupsApi.assignMuawin(groupId, userId),
    onSuccess: () => invalidateAllGroupDetails(queryClient),
  });
}

export function useRemoveMuawin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, userId }: { groupId: string; userId: string }) =>
      groupsApi.removeMuawin(groupId, userId),
    onSuccess: () => invalidateAllGroupDetails(queryClient),
  });
}
