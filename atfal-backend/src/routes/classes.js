const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);
const classDatesController = require(`${__controller}/classDates`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/classes', ...superAdminOnly, controller.createClass);
    router.get('/classes', ...superAdminOnly, controller.listClasses);
    router.get('/classes/:id', ...superAdminOnly, controller.getClass);
    router.patch('/classes/:id', ...superAdminOnly, controller.updateClass);
    router.patch('/classes/:id/status', ...superAdminOnly, controller.setClassStatus);
    router.delete('/classes/:id', ...superAdminOnly, controller.deleteClass);

    router.post('/classes/:classId/dates', ...superAdminOnly, classDatesController.addClassDate);
    router.delete('/classes/:classId/dates/:dateId', ...superAdminOnly, classDatesController.removeClassDate);
}
