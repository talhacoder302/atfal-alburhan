const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { requirePermission } = require(`${__middelwares}/permissions`);
const { ROLES } = require(`${__utils}/roles`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const parkAdminController = require(`${__controller}/parkAdmin`);
const masoolController = require(`${__controller}/masool`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];
// Reading user accounts is also open to view-only roles holding users.read
// (MARKAZI_TEAM); every change stays SUPER_ADMIN-only.
const read = [authenticate, requirePermission(PERMISSIONS.USERS_READ)];

module.exports = (router, controller) => {
    router.post('/users', ...superAdminOnly, controller.createUser);
    router.get('/users', ...read, controller.listUsers);
    router.get('/users/:id', ...read, controller.getUser);
    router.patch('/users/:id', ...superAdminOnly, controller.updateUser);
    router.patch('/users/:id/status', ...superAdminOnly, controller.setUserStatus);
    router.delete('/users/:id', ...superAdminOnly, controller.deleteUser);

    router.get('/users/:id/parks', ...read, parkAdminController.listAssignedParks);
    router.put('/users/:id/parks', ...superAdminOnly, parkAdminController.assignPark);
    router.delete('/users/:id/parks/:parkId', ...superAdminOnly, parkAdminController.removePark);

    router.get('/users/:id/cities', ...read, masoolController.listAssignedCities);
    router.put('/users/:id/cities', ...superAdminOnly, masoolController.assignCity);
    router.delete('/users/:id/cities/:cityId', ...superAdminOnly, masoolController.removeCity);
}
