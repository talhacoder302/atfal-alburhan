const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);

const read = [authenticate, attachScope, requirePermission(PERMISSIONS.REPORTS_READ)];

module.exports = (router, controller) => {
    router.get('/reports/atfal', ...read, controller.listAtfalReport);
    router.get('/reports/atfal/export', ...read, controller.exportAtfalReport);
    router.get('/reports/atfal/murabbi-options', ...read, controller.getMurabbiOptions);

    router.get('/reports/attendance', ...read, controller.listAttendanceReport);
    router.get('/reports/attendance/export', ...read, controller.exportAttendanceReport);

    router.get('/reports/activities', ...read, controller.listActivitiesReport);
    router.get('/reports/activities/export', ...read, controller.exportActivitiesReport);
}
