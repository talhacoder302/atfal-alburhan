const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.CITIES_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.CITIES_MANAGE)];

module.exports = (router, controller) => {
    router.post('/cities', ...manage, controller.createCity);
    router.get('/cities', ...read, controller.listCities);
    router.get('/cities/:id', ...read, controller.getCity);
    router.patch('/cities/:id', ...manage, controller.updateCity);
    router.patch('/cities/:id/status', ...manage, controller.setCityStatus);
    router.delete('/cities/:id', ...manage, controller.deleteCity);
}
