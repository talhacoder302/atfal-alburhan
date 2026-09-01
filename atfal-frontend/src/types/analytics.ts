import type { AttendanceStatus } from "@/lib/attendance";
import type { Gender } from "@/lib/gender";

export type AnalyticsDateRangeParams = {
  startDate?: string;
  endDate?: string;
};

export type AnalyticsCityRef = { _id: string; name: string };
export type AnalyticsParkRef = { _id: string; name: string; city?: AnalyticsCityRef | null };
export type AnalyticsClassRef = { _id: string; name: string };

export type AttendanceStatusSummary = {
  present: number;
  absent: number;
  leave: number;
  totalSessions: number;
  percentage: number;
};

export type AttendanceTrendPoint = {
  date: string;
  present: number;
  absent: number;
  leave: number;
  percentage: number;
};

export type RecentSession = {
  classDateId: string;
  date: string;
  class: AnalyticsClassRef | null;
  park: AnalyticsParkRef | null;
  totalAtfal: number;
  present: number;
  absent: number;
  leave: number;
  percentage: number;
};

export type GroupComparisonEntry = {
  groupId: string;
  groupName: string;
  parkId: string | null;
  parkName: string | null;
  cityId: string | null;
  present: number;
  absent: number;
  leave: number;
  totalSessions: number;
  percentage: number;
};

export type OverviewAnalytics = {
  counts: {
    cities: number;
    parks: number;
    groups: number;
    activeAtfal: number;
    murabbi: number;
    muawin: number;
  };
  attendance: AttendanceStatusSummary;
  recentSessions: RecentSession[];
  trend: AttendanceTrendPoint[];
  groupComparison: GroupComparisonEntry[];
};

export type StudentAnalyticsGroupRef = {
  _id: string;
  name: string;
  isActive: boolean;
  park?: {
    _id: string;
    name: string;
    isActive: boolean;
    city?: AnalyticsCityRef;
  };
};

export type StudentAnalyticsStudent = {
  _id: string;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: Gender;
  contactNumber: string;
  address: string;
  group: StudentAnalyticsGroupRef;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StudentAttendanceHistoryItem = {
  classDateId: string;
  date: string;
  class: AnalyticsClassRef;
  park: AnalyticsParkRef | null;
  status: AttendanceStatus;
};

export type StudentAnalytics = {
  student: StudentAnalyticsStudent;
  summary: AttendanceStatusSummary;
  history: StudentAttendanceHistoryItem[];
};

export type GroupAnalyticsGroup = {
  _id: string;
  name: string;
  description: string;
  isActive: boolean;
  park: {
    _id: string;
    name: string;
    isActive: boolean;
    city?: AnalyticsCityRef;
  };
};

export type GroupAnalytics = {
  group: GroupAnalyticsGroup;
  totalAtfal: number;
  summary: AttendanceStatusSummary;
  trend: AttendanceTrendPoint[];
};

export type ParkAnalyticsPark = {
  _id: string;
  name: string;
  isActive: boolean;
  city: AnalyticsCityRef;
};

export type ParkAnalytics = {
  park: ParkAnalyticsPark;
  totalGroups: number;
  totalActiveAtfal: number;
  totalClasses: number;
  summary: AttendanceStatusSummary;
};
