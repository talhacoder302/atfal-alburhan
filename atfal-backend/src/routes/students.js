const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/students', ...superAdminOnly, controller.createStudent);
    router.get('/students', ...superAdminOnly, controller.listStudents);
    router.get('/students/:id', ...superAdminOnly, controller.getStudent);
    router.patch('/students/:id', ...superAdminOnly, controller.updateStudent);
    router.patch('/students/:id/status', ...superAdminOnly, controller.setStudentStatus);
    router.patch('/students/:id/move', ...superAdminOnly, controller.moveStudent);
    router.delete('/students/:id', ...superAdminOnly, controller.deleteStudent);
}
