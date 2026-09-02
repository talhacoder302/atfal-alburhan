export const ACTIVITY_TYPES = [
  "SWIMMING",
  "FOOTBALL",
  "CRICKET",
  "TRIP",
  "CAMP",
  "COMPETITION",
  "TRAINING",
  "OTHER",
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  SWIMMING: "Swimming",
  FOOTBALL: "Football",
  CRICKET: "Cricket",
  TRIP: "Trip",
  CAMP: "Camp",
  COMPETITION: "Competition",
  TRAINING: "Training",
  OTHER: "Other",
};

export const PARTICIPANT_STATUSES = ["REGISTERED", "ATTENDED", "ABSENT"] as const;

export type ParticipantStatus = (typeof PARTICIPANT_STATUSES)[number];

export const PARTICIPANT_STATUS_LABELS: Record<ParticipantStatus, string> = {
  REGISTERED: "Registered",
  ATTENDED: "Attended",
  ABSENT: "Absent",
};

/** Low-saturation per-status accent, matching the Class Attendance badge convention. */
export const PARTICIPANT_STATUS_BADGE_STYLES: Record<ParticipantStatus, string> = {
  REGISTERED: "bg-info/10 text-info ring-info/25",
  ATTENDED: "bg-success/10 text-success ring-success/25",
  ABSENT: "bg-destructive/10 text-destructive ring-destructive/25",
};

export type ActivityParkRef = {
  _id: string;
  name: string;
  isActive: boolean;
  city?: { _id: string; name: string };
};

export type ActivityGroupRollup = {
  _id: string;
  name: string;
  isActive: boolean;
  participantCount: number;
};

export type Activity = {
  _id: string;
  name: string;
  activityType: ActivityType;
  date: string;
  startTime: string;
  endTime: string;
  park: ActivityParkRef;
  location: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  /** Always present on list/detail responses. */
  participantCount?: number;
  /** Only present on a single-activity detail fetch — derived rollup of current participants' groups. */
  groups?: ActivityGroupRollup[];
};

export type ActivitiesStatusFilter = "all" | "active" | "inactive";
export type ActivitiesWhenFilter = "all" | "upcoming" | "past";

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListActivitiesParams = {
  page?: number;
  limit?: number;
  search?: string;
  activityType?: ActivityType | "all";
  status?: ActivitiesStatusFilter;
  park?: string;
  city?: string;
  when?: ActivitiesWhenFilter;
  sortBy?: "name" | "date" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type ListActivitiesResponse = {
  activities: Activity[];
  pagination: PaginationMeta;
};

export type CreateActivityPayload = {
  name: string;
  activityType: ActivityType;
  date: string;
  startTime?: string;
  endTime?: string;
  park: string;
  location?: string;
  description?: string;
  isActive?: boolean;
};

export type UpdateActivityPayload = {
  name?: string;
  activityType?: ActivityType;
  date?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  description?: string;
};

export type ActivityParticipantStudentRef = {
  _id: string;
  name: string;
  fatherName: string;
  isActive: boolean;
};

export type ActivityParticipantGroupRef = {
  _id: string;
  name: string;
  isActive: boolean;
};

export type ActivityParticipant = {
  _id: string;
  activity: string;
  student: ActivityParticipantStudentRef;
  group: ActivityParticipantGroupRef;
  status: ParticipantStatus;
  createdAt: string;
  updatedAt: string;
};

export type ListParticipantsParams = {
  page?: number;
  limit?: number;
  search?: string;
  group?: string;
  status?: ParticipantStatus | "all";
};

export type ListParticipantsResponse = {
  participants: ActivityParticipant[];
  pagination: PaginationMeta;
};

export type EligibleAtfalStudent = {
  _id: string;
  name: string;
  fatherName: string;
  group: { _id: string; name: string; isActive: boolean };
};

export type GetEligibleAtfalParams = {
  page?: number;
  limit?: number;
  search?: string;
  groups?: string[];
};

export type EligibleAtfalResponse = {
  students: EligibleAtfalStudent[];
  pagination: PaginationMeta;
};

export type AddParticipantsPayload = {
  students: string[];
};
