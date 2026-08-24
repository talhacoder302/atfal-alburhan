const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/parks', ...superAdminOnly, controller.createPark);
    router.get('/parks', ...superAdminOnly, controller.listParks);
    router.get('/parks/:id', ...superAdminOnly, controller.getPark);
    router.patch('/parks/:id', ...superAdminOnly, controller.updatePark);
    router.patch('/parks/:id/status', ...superAdminOnly, controller.setParkStatus);
    router.delete('/parks/:id', ...superAdminOnly, controller.deletePark);
}
