const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const { resolveParkOfClass } = require(`${__utils}/scope`);
const classDatesController = require(`${__controller}/classDates`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.CLASSES_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.CLASSES_MANAGE)];
const ownClassPark = (req) => resolveParkOfClass(req.params.id);
const bodyPark = (req) => req.body?.park ?? null;
const paramClassPark = (req) => resolveParkOfClass(req.params.classId);

module.exports = (router, controller) => {
    router.post('/classes', ...manage, requireParkScope(bodyPark), controller.createClass);
    router.get('/classes', ...read, controller.listClasses);
    router.get('/classes/:id', ...read, requireParkScope(ownClassPark), controller.getClass);
    router.patch('/classes/:id', ...manage, requireParkScope(ownClassPark), controller.updateClass);
    router.patch('/classes/:id/status', ...manage, requireParkScope(ownClassPark), controller.setClassStatus);
    router.delete('/classes/:id', ...manage, requireParkScope(ownClassPark), controller.deleteClass);

    router.post(
        '/classes/:classId/dates',
        ...manage,
        requireParkScope(paramClassPark),
        classDatesController.addClassDate
    );
    router.delete(
        '/classes/:classId/dates/:dateId',
        ...manage,
        requireParkScope(paramClassPark),
        classDatesController.removeClassDate
    );
}
