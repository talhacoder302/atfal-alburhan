import type { ActivityType, ParticipantStatus } from "@/types/activity";
import type { User } from "@/types/auth";
import type { PaginationMeta, StudentGroupRef } from "@/types/student";

export type StudentProfile = {
  student: {
    _id: string;
    name: string;
    fatherName: string;
    dateOfBirth: string;
    gender: "MALE" | "FEMALE";
    contactNumber: string;
    address: string;
    group: StudentGroupRef;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  };
  team: {
    murabbi: User | null;
    muawins: User[];
  };
  activitiesCount: number;
};

export type StudentActivityHistoryItem = {
  participantId: string;
  activity: {
    _id: string;
    name: string;
    activityType: ActivityType;
    date: string;
  };
  park: { _id: string; name: string } | null;
  status: ParticipantStatus;
};

export type StudentActivitiesResponse = {
  activities: StudentActivityHistoryItem[];
  pagination: PaginationMeta;
};

export type StudentGroupHistoryEntry = {
  _id: string | null;
  group: { _id: string; name: string; isActive: boolean };
  park: { _id: string; name: string; city?: { _id: string; name: string } } | null;
  fromDate: string;
  toDate: string | null;
};

export type StudentGroupHistoryResponse = {
  history: StudentGroupHistoryEntry[];
};

export type ListStudentActivitiesParams = {
  page?: number;
  limit?: number;
};
