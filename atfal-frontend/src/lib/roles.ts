export const ROLES = [
  "SUPER_ADMIN",
  "MARKAZI_TEAM",
  "MASOOL",
  "PARK_ADMIN",
  "ADMIN_TEAM",
  "MURABBI",
  "MUAWIN",
  "IT_TEAM",
  "KHIDMAT_TEAM",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  MARKAZI_TEAM: "Markazi Team",
  MASOOL: "Masool",
  PARK_ADMIN: "Park Admin",
  ADMIN_TEAM: "Admin Team",
  MURABBI: "Murabbi",
  MUAWIN: "Muawin",
  IT_TEAM: "IT Team",
  KHIDMAT_TEAM: "Khidmat Team",
};

/** Tasteful, low-saturation per-role accent used for badges/avatars so roles are scannable at a glance. */
export const ROLE_BADGE_STYLES: Record<Role, string> = {
  SUPER_ADMIN: "bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300 dark:ring-violet-400/30",
  MARKAZI_TEAM: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-400/30",
  MASOOL: "bg-orange-500/10 text-orange-700 ring-orange-500/25 dark:text-orange-300 dark:ring-orange-400/30",
  PARK_ADMIN: "bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-300 dark:ring-sky-400/30",
  ADMIN_TEAM: "bg-fuchsia-500/10 text-fuchsia-700 ring-fuchsia-500/25 dark:text-fuchsia-300 dark:ring-fuchsia-400/30",
  MURABBI: "bg-teal-500/10 text-teal-700 ring-teal-500/25 dark:text-teal-300 dark:ring-teal-400/30",
  MUAWIN: "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300 dark:ring-amber-400/30",
  IT_TEAM: "bg-indigo-500/10 text-indigo-700 ring-indigo-500/25 dark:text-indigo-300 dark:ring-indigo-400/30",
  KHIDMAT_TEAM: "bg-rose-500/10 text-rose-700 ring-rose-500/25 dark:text-rose-300 dark:ring-rose-400/30",
};

/** Solid-tone variant of the role accent, used for avatar rings/backgrounds. */
export const ROLE_AVATAR_STYLES: Record<Role, string> = {
  SUPER_ADMIN: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  MARKAZI_TEAM: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  MASOOL: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  PARK_ADMIN: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  ADMIN_TEAM: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300",
  MURABBI: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
  MUAWIN: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  IT_TEAM: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  KHIDMAT_TEAM: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

/** Solid dot color per role, used for small indicators (e.g. in the role select list). */
export const ROLE_DOT_STYLES: Record<Role, string> = {
  SUPER_ADMIN: "bg-violet-500",
  MARKAZI_TEAM: "bg-emerald-500",
  MASOOL: "bg-orange-500",
  PARK_ADMIN: "bg-sky-500",
  ADMIN_TEAM: "bg-fuchsia-500",
  MURABBI: "bg-teal-500",
  MUAWIN: "bg-amber-500",
  IT_TEAM: "bg-indigo-500",
  KHIDMAT_TEAM: "bg-rose-500",
};
