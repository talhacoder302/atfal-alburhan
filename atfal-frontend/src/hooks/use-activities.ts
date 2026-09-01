"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { activitiesApi } from "@/lib/activities-api";
import type {
  AddParticipantsPayload,
  CreateActivityPayload,
  GetEligibleAtfalParams,
  ListActivitiesParams,
  ListParticipantsParams,
  UpdateActivityPayload,
} from "@/types/activity";

export const ACTIVITIES_QUERY_KEY = ["activities"] as const;

export function useActivitiesList(params: ListActivitiesParams) {
  return useQuery({
    queryKey: [...ACTIVITIES_QUERY_KEY, params],
    queryFn: () => activitiesApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useActivity(id: string | undefined) {
  return useQuery({
    queryKey: [...ACTIVITIES_QUERY_KEY, "detail", id],
    queryFn: () => activitiesApi.get(id as string),
    enabled: !!id,
  });
}

function invalidateActivities(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ACTIVITIES_QUERY_KEY });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateActivityPayload) => activitiesApi.create(payload),
    onSuccess: () => invalidateActivities(queryClient),
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateActivityPayload }) =>
      activitiesApi.update(id, payload),
    onSuccess: () => invalidateActivities(queryClient),
  });
}

export function useSetActivityStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => activitiesApi.setStatus(id, isActive),
    onSuccess: () => invalidateActivities(queryClient),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => activitiesApi.remove(id),
    onSuccess: () => invalidateActivities(queryClient),
  });
}

export function useEligibleAtfal(activityId: string | undefined, params: GetEligibleAtfalParams) {
  return useQuery({
    queryKey: [...ACTIVITIES_QUERY_KEY, "eligible-atfal", activityId, params],
    queryFn: () => activitiesApi.getEligibleAtfal(activityId as string, params),
    enabled: !!activityId,
    placeholderData: keepPreviousData,
  });
}

export function useActivityParticipants(activityId: string | undefined, params: ListParticipantsParams) {
  return useQuery({
    queryKey: [...ACTIVITIES_QUERY_KEY, "participants", activityId, params],
    queryFn: () => activitiesApi.listParticipants(activityId as string, params),
    enabled: !!activityId,
    placeholderData: keepPreviousData,
  });
}

function invalidateParticipants(queryClient: ReturnType<typeof useQueryClient>, activityId: string) {
  queryClient.invalidateQueries({ queryKey: [...ACTIVITIES_QUERY_KEY, "participants", activityId] });
  queryClient.invalidateQueries({ queryKey: [...ACTIVITIES_QUERY_KEY, "eligible-atfal", activityId] });
  queryClient.invalidateQueries({ queryKey: [...ACTIVITIES_QUERY_KEY, "detail", activityId] });
  invalidateActivities(queryClient);
}

export function useAddParticipants() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ activityId, payload }: { activityId: string; payload: AddParticipantsPayload }) =>
      activitiesApi.addParticipants(activityId, payload),
    onSuccess: (_data, variables) => invalidateParticipants(queryClient, variables.activityId),
  });
}

export function useRemoveParticipant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ activityId, studentId }: { activityId: string; studentId: string }) =>
      activitiesApi.removeParticipant(activityId, studentId),
    onSuccess: (_data, variables) => invalidateParticipants(queryClient, variables.activityId),
  });
}

export function useUpdateParticipantStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      activityId,
      studentId,
      status,
    }: {
      activityId: string;
      studentId: string;
      status: string;
    }) => activitiesApi.updateParticipantStatus(activityId, studentId, status),
    onSuccess: (_data, variables) => invalidateParticipants(queryClient, variables.activityId),
  });
}
