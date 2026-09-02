import type { AttendanceStatus } from "@/lib/attendance";
import type { Gender } from "@/lib/gender";
import type { ActivityType, ParticipantStatus } from "@/types/activity";
import type { StudentGroupRef } from "@/types/student";

export type ReportPagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

// ----------------------------- Atfal Report -----------------------------

export type AtfalReportRow = {
  _id: string;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: Gender;
  contactNumber: string;
  address: string;
  group: StudentGroupRef;
  isActive: boolean;
};

export type AtfalReportStatusFilter = "all" | "active" | "inactive";

export type ListAtfalReportParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: AtfalReportStatusFilter;
  city?: string;
  park?: string;
  group?: string;
  murabbi?: string;
  sortBy?: "name" | "dateOfBirth" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type ListAtfalReportResponse = {
  rows: AtfalReportRow[];
  pagination: ReportPagination;
};

export type MurabbiOption = { _id: string; name: string };

// --------------------------- Attendance Report ---------------------------

export type AttendanceReportRow = {
  _id: string;
  date: string;
  studentName: string;
  studentFatherName: string;
  group: string;
  park: string;
  city: string;
  class: string;
  status: AttendanceStatus;
  remarks: string;
};

export type AttendanceReportSummary = {
  present: number;
  absent: number;
  leave: number;
  totalSessions: number;
  percentage: number;
};

export type ListAttendanceReportParams = {
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
  park?: string;
  group?: string;
  class?: string;
  startDate?: string;
  endDate?: string;
  attendanceStatus?: AttendanceStatus | "all";
};

export type ListAttendanceReportResponse = {
  rows: AttendanceReportRow[];
  pagination: ReportPagination;
  summary: AttendanceReportSummary;
};

// --------------------------- Activities Report ---------------------------

export type ActivityReportRow = {
  _id: string;
  date: string;
  activityName: string;
  activityType: ActivityType;
  park: string;
  city: string;
  group: string;
  studentName: string;
  studentFatherName: string;
  status: ParticipantStatus;
};

export type ActivitiesReportSummary = {
  counts: Partial<Record<ParticipantStatus, number>>;
  total: number;
};

export type ListActivitiesReportParams = {
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
  park?: string;
  group?: string;
  activityType?: ActivityType | "all";
  startDate?: string;
  endDate?: string;
  participantStatus?: ParticipantStatus | "all";
};

export type ListActivitiesReportResponse = {
  rows: ActivityReportRow[];
  pagination: ReportPagination;
  summary: ActivitiesReportSummary;
};

export type ReportExportFormat = "csv" | "xlsx";
