const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.get('/analytics/overview', ...superAdminOnly, controller.getOverview);
    router.get('/analytics/students/:id', ...superAdminOnly, controller.getStudentAnalytics);
    router.get('/analytics/groups/:id', ...superAdminOnly, controller.getGroupAnalytics);
    router.get('/analytics/parks/:id', ...superAdminOnly, controller.getParkAnalytics);
}
