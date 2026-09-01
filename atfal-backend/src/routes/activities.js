const { authenticate } = require(`${__middelwares}/auth`);
const { checkRole } = require(`${__middelwares}/roles`);
const { ROLES } = require(`${__utils}/roles`);
const activityParticipantsController = require(`${__controller}/activityParticipants`);

const superAdminOnly = [authenticate, checkRole(ROLES.SUPER_ADMIN)];

module.exports = (router, controller) => {
    router.post('/activities', ...superAdminOnly, controller.createActivity);
    router.get('/activities', ...superAdminOnly, controller.listActivities);
    router.get('/activities/:id', ...superAdminOnly, controller.getActivity);
    router.patch('/activities/:id', ...superAdminOnly, controller.updateActivity);
    router.patch('/activities/:id/status', ...superAdminOnly, controller.setActivityStatus);
    router.delete('/activities/:id', ...superAdminOnly, controller.deleteActivity);

    router.get('/activities/:id/eligible-atfal', ...superAdminOnly, activityParticipantsController.getEligibleAtfal);
    router.get('/activities/:id/participants', ...superAdminOnly, activityParticipantsController.listParticipants);
    router.post('/activities/:id/participants', ...superAdminOnly, activityParticipantsController.addParticipants);
    router.delete('/activities/:id/participants/:studentId', ...superAdminOnly, activityParticipantsController.removeParticipant);
    router.patch('/activities/:id/participants/:studentId/status', ...superAdminOnly, activityParticipantsController.updateParticipantStatus);
}
