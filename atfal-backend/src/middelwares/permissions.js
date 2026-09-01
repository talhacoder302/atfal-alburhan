const { responseHandler } = require(`${__utils}/responseHandler`);
const { hasPermission } = require(`${__utils}/permissions`);
const { getUserScope, canAccessPark } = require(`${__utils}/scope`);

/** Placed right after `authenticate` — computes the caller's data scope once per request. */
exports.attachScope = async (req, res, next) => {
    try {
        req.scope = await getUserScope(req.user);
        next();
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

exports.requirePermission = (permission) => {
    return (req, res, next) => {
        if (!hasPermission(req.user.role, permission)) {
            return responseHandler.unauthorized(res, [], "Access denied. You don't have permission.");
        }
        next();
    };
};

/**
 * Guards a single-resource route (`/parks/:id`, `/groups/:id`, ...) by
 * resolving that resource's owning Park and checking it against the caller's
 * scope. `resolvePark(req)` is async and returns an ObjectId|null — null
 * (resource not found) is let through so the controller's own not-found
 * handling produces its normal message, rather than leaking existence via a
 * different error shape here.
 */
exports.requireParkScope = (resolvePark) => {
    return async (req, res, next) => {
        try {
            const parkId = await resolvePark(req);
            if (parkId === null || parkId === undefined) {
                return next();
            }
            const allowed = await canAccessPark(req.scope, parkId);
            if (!allowed) {
                return responseHandler.notFound(res, "Resource not found.");
            }
            next();
        } catch (error) {
            if (error.name === "CastError") {
                return next();
            }
            return responseHandler.error(res, error);
        }
    };
};
