export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LEAVE"] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LEAVE: "Leave",
};

/** Low-saturation per-status accent for badges/buttons, drawn from the app's semantic color tokens. */
export const ATTENDANCE_STATUS_BADGE_STYLES: Record<AttendanceStatus, string> = {
  PRESENT: "bg-success/10 text-success ring-success/25",
  ABSENT: "bg-destructive/10 text-destructive ring-destructive/25",
  LEAVE: "bg-warning/10 text-warning ring-warning/25",
};
