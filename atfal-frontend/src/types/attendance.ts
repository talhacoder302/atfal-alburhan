import type { AttendanceStatus } from "@/lib/attendance";
import type { ClassParkRef } from "@/types/class";

export type AttendanceGroupRef = {
  _id: string;
  name: string;
  isActive: boolean;
};

export type AttendanceStudentRef = {
  _id: string;
  name: string;
  fatherName: string;
  group: AttendanceGroupRef;
};

export type AttendanceEntry = {
  student: AttendanceStudentRef;
  status: AttendanceStatus | null;
  remarks: string;
};

export type AttendanceSummary = {
  totalEligible: number;
  present: number;
  absent: number;
  leave: number;
  marked: number;
  unmarked: number;
  percentage: number;
};

export type AttendanceSessionClassRef = {
  _id: string;
  name: string;
  park: ClassParkRef;
  isActive: boolean;
  isDeleted: boolean;
};

export type AttendanceSession = {
  classDate: { _id: string; date: string };
  class: AttendanceSessionClassRef;
  students: AttendanceEntry[];
  summary: AttendanceSummary;
};

export type ClassSessionHistoryItem = {
  classDate: { _id: string; date: string };
  summary: AttendanceSummary;
  isTaken: boolean;
};

export type ClassSessionsResponse = {
  sessions: ClassSessionHistoryItem[];
};

export type SaveAttendanceRecord = {
  student: string;
  status: AttendanceStatus;
  remarks?: string;
};

export type SaveAttendancePayload = {
  records: SaveAttendanceRecord[];
};
