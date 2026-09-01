const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const { resolveParkOfStudent, resolveParkOfGroup } = require(`${__utils}/scope`);

const read = [authenticate, attachScope, requirePermission(PERMISSIONS.ANALYTICS_READ)];
const studentPark = (req) => resolveParkOfStudent(req.params.id);
const groupPark = (req) => resolveParkOfGroup(req.params.id);
const ownParkId = (req) => req.params.id;

module.exports = (router, controller) => {
    router.get('/analytics/overview', ...read, controller.getOverview);
    router.get('/analytics/students/:id', ...read, requireParkScope(studentPark), controller.getStudentAnalytics);
    router.get('/analytics/groups/:id', ...read, requireParkScope(groupPark), controller.getGroupAnalytics);
    router.get('/analytics/parks/:id', ...read, requireParkScope(ownParkId), controller.getParkAnalytics);
}
