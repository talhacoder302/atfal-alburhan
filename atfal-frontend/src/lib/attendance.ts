export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LEAVE"] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LEAVE: "Leave",
};

/** Low-saturation per-status accent for badges/buttons, matching this app's role-color convention. */
export const ATTENDANCE_STATUS_BADGE_STYLES: Record<AttendanceStatus, string> = {
  PRESENT: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-400/30",
  ABSENT: "bg-rose-500/10 text-rose-700 ring-rose-500/25 dark:text-rose-300 dark:ring-rose-400/30",
  LEAVE: "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300 dark:ring-amber-400/30",
};
