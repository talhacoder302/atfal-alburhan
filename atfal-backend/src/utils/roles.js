const ROLES = Object.freeze({
    SUPER_ADMIN: "SUPER_ADMIN",
    PARK_ADMIN: "PARK_ADMIN",
    ADMIN_TEAM: "ADMIN_TEAM",
    MURABBI: "MURABBI",
    MUAWIN: "MUAWIN",
    IT_TEAM: "IT_TEAM",
    KHIDMAT_TEAM: "KHIDMAT_TEAM",
});

const ROLE_VALUES = Object.values(ROLES);

module.exports = { ROLES, ROLE_VALUES };
