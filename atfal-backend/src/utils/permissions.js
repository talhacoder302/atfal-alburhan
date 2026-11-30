const { ROLES } = require(`${__utils}/roles`);

const PERMISSIONS = Object.freeze({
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
});

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

/**
 * What each role is granted, independent of data scope (scope — which Parks/
 * Groups a non-SUPER_ADMIN can actually reach — is resolved separately by
 * utils/scope.js). SUPER_ADMIN is intentionally absent here: hasPermission()
 * always short-circuits true for it, mirroring the existing checkRole bypass.
 */
/** Every *.read permission in the city/park/group data model (not users). */
const DATA_READ_PERMISSIONS = [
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

const ROLE_PERMISSIONS = Object.freeze({
    // View-only, everywhere — including user accounts. Changes stay with SUPER_ADMIN.
    [ROLES.MARKAZI_TEAM]: [...DATA_READ_PERMISSIONS, PERMISSIONS.USERS_READ],
    // View-only, limited by scope to the Cities they're assigned to (see utils/scope.js).
    [ROLES.MASOOL]: [...DATA_READ_PERMISSIONS],
    [ROLES.PARK_ADMIN]: [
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
    [ROLES.MURABBI]: [
        PERMISSIONS.GROUPS_READ,
        PERMISSIONS.ATFAL_READ,
        PERMISSIONS.CLASSES_READ,
        PERMISSIONS.ATTENDANCE_READ,
        PERMISSIONS.REPORTS_READ,
    ],
    [ROLES.MUAWIN]: [
        PERMISSIONS.GROUPS_READ,
        PERMISSIONS.ATFAL_READ,
        PERMISSIONS.CLASSES_READ,
        PERMISSIONS.ATTENDANCE_READ,
        PERMISSIONS.REPORTS_READ,
    ],
    // Foundation only — no permissions granted yet, per brief.
    [ROLES.ADMIN_TEAM]: [],
    [ROLES.IT_TEAM]: [],
    [ROLES.KHIDMAT_TEAM]: [],
});

function hasPermission(role, permission) {
    if (role === ROLES.SUPER_ADMIN) return true;
    return (ROLE_PERMISSIONS[role] || []).includes(permission);
}

module.exports = { PERMISSIONS, ALL_PERMISSIONS, ROLE_PERMISSIONS, hasPermission };
