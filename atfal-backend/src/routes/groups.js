const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { ROLES } = require(`${__utils}/roles`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const { resolveParkOfGroup } = require(`${__utils}/scope`);
const groupTeamController = require(`${__controller}/groupTeam`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.GROUPS_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.GROUPS_MANAGE)];
// Assigning/removing a Group's Murabbi/Muawin stays SUPER_ADMIN-only — not part
// of the Park Admin permission set for this phase.
const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];
const ownGroupPark = (req) => resolveParkOfGroup(req.params.id);
const bodyPark = (req) => req.body?.park ?? null;

module.exports = (router, controller) => {
    router.post('/groups', ...manage, requireParkScope(bodyPark), controller.createGroup);
    router.get('/groups', ...read, controller.listGroups);
    router.get('/groups/:id', ...read, requireParkScope(ownGroupPark), controller.getGroup);
    router.patch('/groups/:id', ...manage, requireParkScope(ownGroupPark), controller.updateGroup);
    router.patch('/groups/:id/status', ...manage, requireParkScope(ownGroupPark), controller.setGroupStatus);
    router.delete('/groups/:id', ...manage, requireParkScope(ownGroupPark), controller.deleteGroup);

    router.put('/groups/:groupId/murabbi', ...superAdminOnly, groupTeamController.assignMurabbi);
    router.delete('/groups/:groupId/murabbi', ...superAdminOnly, groupTeamController.removeMurabbi);
    router.post('/groups/:groupId/muawin', ...superAdminOnly, groupTeamController.assignMuawin);
    router.delete('/groups/:groupId/muawin/:userId', ...superAdminOnly, groupTeamController.removeMuawin);
}
