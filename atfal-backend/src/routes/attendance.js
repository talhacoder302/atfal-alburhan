const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const { resolveParkOfClass, resolveParkOfClassDate } = require(`${__utils}/scope`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.ATTENDANCE_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.ATTENDANCE_MANAGE)];
const classPark = (req) => resolveParkOfClass(req.params.classId);
const classDatePark = (req) => resolveParkOfClassDate(req.params.classDateId);

module.exports = (router, controller) => {
    router.get('/attendance/classes/:classId/sessions', ...read, requireParkScope(classPark), controller.getClassSessions);
    router.get('/attendance/sessions/:classDateId', ...read, requireParkScope(classDatePark), controller.getSession);
    router.post('/attendance/sessions/:classDateId', ...manage, requireParkScope(classDatePark), controller.saveAttendance);
}
