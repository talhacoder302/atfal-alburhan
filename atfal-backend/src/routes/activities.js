const { authenticate } = require(`${__middelwares}/auth`);
const { attachScope, requirePermission, requireParkScope } = require(`${__middelwares}/permissions`);
const { PERMISSIONS } = require(`${__utils}/permissions`);
const { resolveParkOfActivity } = require(`${__utils}/scope`);
const activityParticipantsController = require(`${__controller}/activityParticipants`);

const authScoped = [authenticate, attachScope];
const read = [...authScoped, requirePermission(PERMISSIONS.ACTIVITIES_READ)];
const manage = [...authScoped, requirePermission(PERMISSIONS.ACTIVITIES_MANAGE)];
const ownActivityPark = (req) => resolveParkOfActivity(req.params.id);
const bodyPark = (req) => req.body?.park ?? null;

module.exports = (router, controller) => {
    router.post('/activities', ...manage, requireParkScope(bodyPark), controller.createActivity);
    router.get('/activities', ...read, controller.listActivities);
    router.get('/activities/:id', ...read, requireParkScope(ownActivityPark), controller.getActivity);
    router.patch('/activities/:id', ...manage, requireParkScope(ownActivityPark), controller.updateActivity);
    router.patch('/activities/:id/status', ...manage, requireParkScope(ownActivityPark), controller.setActivityStatus);
    router.delete('/activities/:id', ...manage, requireParkScope(ownActivityPark), controller.deleteActivity);

    router.get(
        '/activities/:id/eligible-atfal',
        ...manage,
        requireParkScope(ownActivityPark),
        activityParticipantsController.getEligibleAtfal
    );
    router.get(
        '/activities/:id/participants',
        ...read,
        requireParkScope(ownActivityPark),
        activityParticipantsController.listParticipants
    );
    router.post(
        '/activities/:id/participants',
        ...manage,
        requireParkScope(ownActivityPark),
        activityParticipantsController.addParticipants
    );
    router.delete(
        '/activities/:id/participants/:studentId',
        ...manage,
        requireParkScope(ownActivityPark),
        activityParticipantsController.removeParticipant
    );
    router.patch(
        '/activities/:id/participants/:studentId/status',
        ...manage,
        requireParkScope(ownActivityPark),
        activityParticipantsController.updateParticipantStatus
    );
}
