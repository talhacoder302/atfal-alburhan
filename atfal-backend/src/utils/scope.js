const Activity = require(`${__models}/activity`);
const CityMasoolAssignment = require(`${__models}/cityMasoolAssignment`);
const Class = require(`${__models}/class`);
const ClassDate = require(`${__models}/classDate`);
const Group = require(`${__models}/group`);
const GroupMurabbi = require(`${__models}/groupMurabbi`);
const MurabbiMuawin = require(`${__models}/murabbiMuawin`);
const ParkAdminAssignment = require(`${__models}/parkAdminAssignment`);
const Park = require(`${__models}/park`);
const Student = require(`${__models}/student`);
const { ROLES } = require(`${__utils}/roles`);

/**
 * Resolves what a user is allowed to reach, independent of *what* permission
 * they're exercising (that's utils/permissions.js). `all:true` means "no
 * scope filter needed anywhere" — reused by every list controller so a
 * SUPER_ADMIN's query is never altered.
 */
async function getUserScope(user) {
    // MARKAZI_TEAM reaches everything too, but holds only *.read permissions,
    // so an unrestricted scope never lets it change anything.
    if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.MARKAZI_TEAM) {
        return { all: true, parkIds: null, groupIds: null };
    }

    // A Masool reaches every Park in the Cities they're assigned — resolved
    // per request, so a Park added to their City later is covered immediately.
    if (user.role === ROLES.MASOOL) {
        const cityIds = await CityMasoolAssignment.find({ user: user._id }).distinct("city");
        const parkIds = cityIds.length ? await Park.find({ city: { $in: cityIds } }).distinct("_id") : [];
        return { all: false, cityIds, parkIds, groupIds: null };
    }

    if (user.role === ROLES.PARK_ADMIN) {
        const parkIds = await ParkAdminAssignment.find({ user: user._id }).distinct("park");
        return { all: false, parkIds, groupIds: null };
    }

    if (user.role === ROLES.MURABBI) {
        const groupIds = await GroupMurabbi.find({ murabbi: user._id, isActive: true }).distinct("group");
        return { all: false, parkIds: null, groupIds };
    }

    if (user.role === ROLES.MUAWIN) {
        const groupIds = await MurabbiMuawin.find({ muawin: user._id, isActive: true }).distinct("group");
        return { all: false, parkIds: null, groupIds };
    }

    // ADMIN_TEAM / IT_TEAM / KHIDMAT_TEAM — no permissions granted yet, so no
    // scope is ever consulted, but return an empty (not null) shape defensively.
    return { all: false, parkIds: [], groupIds: [] };
}

/** null = no filter needed (matches everything). Otherwise an array, possibly empty. */
async function getAccessibleParkIds(scope) {
    if (scope.all) return null;
    if (scope.parkIds !== null) return scope.parkIds;
    if (scope.groupIds !== null) {
        if (scope.groupIds.length === 0) return [];
        return Group.find({ _id: { $in: scope.groupIds } }).distinct("park");
    }
    return [];
}

/** null = no filter needed (matches everything). Otherwise an array, possibly empty. */
async function getAccessibleGroupIds(scope) {
    if (scope.all) return null;
    if (scope.groupIds !== null) return scope.groupIds;
    if (scope.parkIds !== null) {
        if (scope.parkIds.length === 0) return [];
        return Group.find({ park: { $in: scope.parkIds } }).distinct("_id");
    }
    return [];
}

/**
 * null = no filter needed (matches everything). Otherwise an array, possibly
 * empty. A Masool's Cities come straight from their assignments (so a City
 * with no Parks yet is still visible to them); for Park/Group-scoped roles
 * it's the Cities their reachable Parks belong to.
 */
async function getAccessibleCityIds(scope) {
    if (scope.all) return null;
    if (Array.isArray(scope.cityIds)) return scope.cityIds;
    const parkIds = await getAccessibleParkIds(scope);
    if (!parkIds.length) return [];
    return Park.find({ _id: { $in: parkIds } }).distinct("city");
}

async function canAccessCity(scope, cityId) {
    if (!cityId) return false;
    const ids = await getAccessibleCityIds(scope);
    if (ids === null) return true;
    return ids.some((id) => id.toString() === cityId.toString());
}

/**
 * Combines a query's own requested park restriction (e.g. from a `park` or
 * `city` filter param — `candidateParkIds`, or `null` for "no restriction
 * requested") with the caller's actual scope, so a caller-supplied filter can
 * only ever narrow their access, never widen it. Returns a Mongo filter value
 * to assign to the `park` field, or `null` if no filter is needed at all.
 */
function scopeParkFilter(candidateParkIds, accessibleParkIds) {
    if (accessibleParkIds === null) {
        return candidateParkIds === null ? null : { $in: candidateParkIds };
    }
    if (candidateParkIds === null) {
        return { $in: accessibleParkIds };
    }
    const allowedSet = new Set(accessibleParkIds.map((id) => id.toString()));
    return { $in: candidateParkIds.filter((id) => allowedSet.has(id.toString())) };
}

/**
 * Group-level mirror of `scopeParkFilter` — combines a query's own requested
 * group restriction (`candidateGroupIds`, or `null` for "no restriction
 * requested") with the caller's actual scope, so a caller-supplied filter can
 * only ever narrow their access, never widen it. Returns a Mongo filter value
 * to assign to the `group` field, or `null` if no filter is needed at all.
 */
function scopeGroupFilter(candidateGroupIds, accessibleGroupIds) {
    if (accessibleGroupIds === null) {
        return candidateGroupIds === null ? null : { $in: candidateGroupIds };
    }
    if (candidateGroupIds === null) {
        return { $in: accessibleGroupIds };
    }
    const allowedSet = new Set(accessibleGroupIds.map((id) => id.toString()));
    return { $in: candidateGroupIds.filter((id) => allowedSet.has(id.toString())) };
}

async function canAccessPark(scope, parkId) {
    if (!parkId) return false;
    const ids = await getAccessibleParkIds(scope);
    if (ids === null) return true;
    return ids.some((id) => id.toString() === parkId.toString());
}

async function canAccessGroup(scope, groupId) {
    if (!groupId) return false;
    const ids = await getAccessibleGroupIds(scope);
    if (ids === null) return true;
    return ids.some((id) => id.toString() === groupId.toString());
}

// --- Park resolvers, for the requireParkScope middleware on single-resource routes ---

async function resolveParkOfGroup(groupId) {
    const group = await Group.findById(groupId).select("park");
    return group ? group.park : null;
}

async function resolveParkOfStudent(studentId) {
    const student = await Student.findById(studentId).populate({ path: "group", select: "park" });
    return student && student.group ? student.group.park : null;
}

async function resolveParkOfClass(classId) {
    const classDoc = await Class.findById(classId).select("park");
    return classDoc ? classDoc.park : null;
}

async function resolveParkOfClassDate(classDateId) {
    const classDate = await ClassDate.findById(classDateId).populate({ path: "class", select: "park" });
    return classDate && classDate.class ? classDate.class.park : null;
}

async function resolveParkOfActivity(activityId) {
    const activity = await Activity.findById(activityId).select("park");
    return activity ? activity.park : null;
}

module.exports = {
    getUserScope,
    getAccessibleParkIds,
    getAccessibleGroupIds,
    getAccessibleCityIds,
    canAccessCity,
    scopeParkFilter,
    scopeGroupFilter,
    canAccessPark,
    canAccessGroup,
    resolveParkOfGroup,
    resolveParkOfStudent,
    resolveParkOfClass,
    resolveParkOfClassDate,
    resolveParkOfActivity,
};
