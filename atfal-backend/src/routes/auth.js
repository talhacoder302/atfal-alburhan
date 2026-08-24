const { authenticate } = require(`${__middelwares}/auth`);

module.exports = (router, controller) => {
    router.post('/auth/login', controller.login);
    router.get('/auth/me', authenticate, controller.me);
    router.post('/auth/logout', controller.logout);
}
