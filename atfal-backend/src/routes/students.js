const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const { resolveParkOfGroup, resolveParkOfStudent } = require(`${__utils}/scope`);
const studentProfileController = require(`${__controller}/studentProfile`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.ATFAL_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.ATFAL_MANAGE)];
const ownStudentPark = (req) => resolveParkOfStudent(req.params.id);
const bodyGroupPark = (req) => resolveParkOfGroup(req.body?.group);

module.exports = (router, controller) => {
    router.post('/students', ...manage, requireParkScope(bodyGroupPark), controller.createStudent);
    router.get('/students', ...read, controller.listStudents);
    router.get('/students/:id', ...read, requireParkScope(ownStudentPark), controller.getStudent);
    router.patch('/students/:id', ...manage, requireParkScope(ownStudentPark), controller.updateStudent);
    router.patch('/students/:id/status', ...manage, requireParkScope(ownStudentPark), controller.setStudentStatus);
    // A move touches two Parks: the student's current one (via :id) and the
    // target group's one (via the body) — both must be within the caller's scope.
    router.patch(
        '/students/:id/move',
        ...manage,
        requireParkScope(ownStudentPark),
        requireParkScope(bodyGroupPark),
        controller.moveStudent
    );
    router.delete('/students/:id', ...manage, requireParkScope(ownStudentPark), controller.deleteStudent);

    router.get('/students/:id/profile', ...read, requireParkScope(ownStudentPark), studentProfileController.getProfile);
    router.get(
        '/students/:id/activities',
        ...read,
        requireParkScope(ownStudentPark),
        studentProfileController.getStudentActivities
    );
    router.get(
        '/students/:id/group-history',
        ...read,
        requireParkScope(ownStudentPark),
        studentProfileController.getGroupHistory
    );
}
