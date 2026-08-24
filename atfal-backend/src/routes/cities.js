const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/cities', ...superAdminOnly, controller.createCity);
    router.get('/cities', ...superAdminOnly, controller.listCities);
    router.get('/cities/:id', ...superAdminOnly, controller.getCity);
    router.patch('/cities/:id', ...superAdminOnly, controller.updateCity);
    router.patch('/cities/:id/status', ...superAdminOnly, controller.setCityStatus);
    router.delete('/cities/:id', ...superAdminOnly, controller.deleteCity);
}
