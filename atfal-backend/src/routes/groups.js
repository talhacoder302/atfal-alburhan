const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);
const groupTeamController = require(`${__controller}/groupTeam`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/groups', ...superAdminOnly, controller.createGroup);
    router.get('/groups', ...superAdminOnly, controller.listGroups);
    router.get('/groups/:id', ...superAdminOnly, controller.getGroup);
    router.patch('/groups/:id', ...superAdminOnly, controller.updateGroup);
    router.patch('/groups/:id/status', ...superAdminOnly, controller.setGroupStatus);
    router.delete('/groups/:id', ...superAdminOnly, controller.deleteGroup);

    router.put('/groups/:groupId/murabbi', ...superAdminOnly, groupTeamController.assignMurabbi);
    router.delete('/groups/:groupId/murabbi', ...superAdminOnly, groupTeamController.removeMurabbi);
    router.post('/groups/:groupId/muawin', ...superAdminOnly, groupTeamController.assignMuawin);
    router.delete('/groups/:groupId/muawin/:userId', ...superAdminOnly, groupTeamController.removeMuawin);
}
