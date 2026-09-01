const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);
const parkAdminController = require(`${__controller}/parkAdmin`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/users', ...superAdminOnly, controller.createUser);
    router.get('/users', ...superAdminOnly, controller.listUsers);
    router.get('/users/:id', ...superAdminOnly, controller.getUser);
    router.patch('/users/:id', ...superAdminOnly, controller.updateUser);
    router.patch('/users/:id/status', ...superAdminOnly, controller.setUserStatus);
    router.delete('/users/:id', ...superAdminOnly, controller.deleteUser);

    router.get('/users/:id/parks', ...superAdminOnly, parkAdminController.listAssignedParks);
    router.put('/users/:id/parks', ...superAdminOnly, parkAdminController.assignPark);
    router.delete('/users/:id/parks/:parkId', ...superAdminOnly, parkAdminController.removePark);
}
