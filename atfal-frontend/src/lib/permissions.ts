import type { Role } from "@/lib/roles";

export const PERMISSIONS = {
  CITIES_READ: "cities.read",
  CITIES_MANAGE: "cities.manage",
  PARKS_READ: "parks.read",
  PARKS_MANAGE: "parks.manage",
  GROUPS_READ: "groups.read",
  GROUPS_MANAGE: "groups.manage",
  ATFAL_READ: "atfal.read",
  ATFAL_MANAGE: "atfal.manage",
  CLASSES_READ: "classes.read",
  CLASSES_MANAGE: "classes.manage",
  ATTENDANCE_READ: "attendance.read",
  ATTENDANCE_MANAGE: "attendance.manage",
  ACTIVITIES_READ: "activities.read",
  ACTIVITIES_MANAGE: "activities.manage",
  ANALYTICS_READ: "analytics.read",
  REPORTS_READ: "reports.read",
  USERS_READ: "users.read",
  USERS_MANAGE: "users.manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Mirrors the backend's ROLE_PERMISSIONS map (atfal-backend/src/utils/permissions.js)
 * — UI-only convenience for hiding nav/actions the user can't reach. The
 * backend remains the actual enforcement authority; this never grants access
 * on its own.
 */
const DATA_READ_PERMISSIONS: Permission[] = [
  PERMISSIONS.CITIES_READ,
  PERMISSIONS.PARKS_READ,
  PERMISSIONS.GROUPS_READ,
  PERMISSIONS.ATFAL_READ,
  PERMISSIONS.CLASSES_READ,
  PERMISSIONS.ATTENDANCE_READ,
  PERMISSIONS.ACTIVITIES_READ,
  PERMISSIONS.ANALYTICS_READ,
  PERMISSIONS.REPORTS_READ,
];

const ROLE_PERMISSIONS: Partial<Record<Role, Permission[]>> = {
  // View-only everywhere, including user accounts.
  MARKAZI_TEAM: [...DATA_READ_PERMISSIONS, PERMISSIONS.USERS_READ],
  // View-only within the Cities they're assigned to (the backend scopes the data).
  MASOOL: [...DATA_READ_PERMISSIONS],
  PARK_ADMIN: [
    PERMISSIONS.PARKS_READ,
    PERMISSIONS.PARKS_MANAGE,
    PERMISSIONS.GROUPS_READ,
    PERMISSIONS.GROUPS_MANAGE,
    PERMISSIONS.ATFAL_READ,
    PERMISSIONS.ATFAL_MANAGE,
    PERMISSIONS.CLASSES_READ,
    PERMISSIONS.CLASSES_MANAGE,
    PERMISSIONS.ATTENDANCE_READ,
    PERMISSIONS.ATTENDANCE_MANAGE,
    PERMISSIONS.ACTIVITIES_READ,
    PERMISSIONS.ACTIVITIES_MANAGE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.REPORTS_READ,
  ],
  MURABBI: [
    PERMISSIONS.GROUPS_READ,
    PERMISSIONS.ATFAL_READ,
    PERMISSIONS.CLASSES_READ,
    PERMISSIONS.ATTENDANCE_READ,
    PERMISSIONS.REPORTS_READ,
  ],
  MUAWIN: [
    PERMISSIONS.GROUPS_READ,
    PERMISSIONS.ATFAL_READ,
    PERMISSIONS.CLASSES_READ,
    PERMISSIONS.ATTENDANCE_READ,
    PERMISSIONS.REPORTS_READ,
  ],
  ADMIN_TEAM: [],
  IT_TEAM: [],
  KHIDMAT_TEAM: [],
};

export function hasPermission(role: Role | string | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === "SUPER_ADMIN") return true;
  return (ROLE_PERMISSIONS[role as Role] ?? []).includes(permission);
}
