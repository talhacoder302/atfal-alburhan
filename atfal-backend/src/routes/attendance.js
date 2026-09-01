const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.get('/attendance/classes/:classId/sessions', ...superAdminOnly, controller.getClassSessions);
    router.get('/attendance/sessions/:classDateId', ...superAdminOnly, controller.getSession);
    router.post('/attendance/sessions/:classDateId', ...superAdminOnly, controller.saveAttendance);
}
