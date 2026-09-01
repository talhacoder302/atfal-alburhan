const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { ROLES } = require(`${__utils}/roles`);
const { PERMISSIONS } = require(`${__utils}/permissions`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.PARKS_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.PARKS_MANAGE)];
// Creating/deleting a Park is a City-level structural decision — stays SUPER_ADMIN-only
// even though editing an already-assigned Park is delegated to PARK_ADMIN.
const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];
const ownParkId = (req) => req.params.id;

module.exports = (router, controller) => {
    router.post('/parks', ...superAdminOnly, controller.createPark);
    router.get('/parks', ...read, controller.listParks);
    router.get('/parks/:id', ...read, requireParkScope(ownParkId), controller.getPark);
    router.patch('/parks/:id', ...manage, requireParkScope(ownParkId), controller.updatePark);
    router.patch('/parks/:id/status', ...manage, requireParkScope(ownParkId), controller.setParkStatus);
    router.delete('/parks/:id', ...superAdminOnly, controller.deletePark);
}
