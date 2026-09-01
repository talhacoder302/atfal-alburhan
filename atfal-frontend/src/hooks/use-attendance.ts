"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attendanceApi } from "@/lib/attendance-api";
import type { SaveAttendancePayload } from "@/types/attendance";

export const ATTENDANCE_QUERY_KEY = ["attendance"] as const;

export function useClassSessions(classId: string | undefined) {
  return useQuery({
    queryKey: [...ATTENDANCE_QUERY_KEY, "class-sessions", classId],
    queryFn: () => attendanceApi.getClassSessions(classId as string),
    enabled: !!classId,
  });
}

export function useAttendanceSession(classDateId: string | undefined) {
  return useQuery({
    queryKey: [...ATTENDANCE_QUERY_KEY, "session", classDateId],
    queryFn: () => attendanceApi.getSession(classDateId as string),
    enabled: !!classDateId,
  });
}

export function useSaveAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ classDateId, payload }: { classDateId: string; payload: SaveAttendancePayload }) =>
      attendanceApi.saveAttendance(classDateId, payload),
    onSuccess: (data, variables) => {
      queryClient.setQueryData([...ATTENDANCE_QUERY_KEY, "session", variables.classDateId], data);
      // The class's session history (summary counts per date) also depends on this data.
      queryClient.invalidateQueries({ queryKey: [...ATTENDANCE_QUERY_KEY, "class-sessions"] });
    },
  });
}
