import { apiClient } from "@/lib/api-client";
import type {
  AttendanceSession,
  ClassSessionsResponse,
  SaveAttendancePayload,
} from "@/types/attendance";

export const attendanceApi = {
  getClassSessions: (classId: string) =>
    apiClient.get<ClassSessionsResponse>(`/attendance/classes/${classId}/sessions`),
  getSession: (classDateId: string) =>
    apiClient.get<AttendanceSession>(`/attendance/sessions/${classDateId}`),
  saveAttendance: (classDateId: string, payload: SaveAttendancePayload) =>
    apiClient.post<AttendanceSession>(`/attendance/sessions/${classDateId}`, payload),
};
