const { responseHandler } = require(`${__utils}/responseHandler`);
const { ROLES } = require(`${__utils}/roles`);

exports.checkRole = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user) {
            return responseHandler.unauthorized(
                res,
                [],
                "Unauthorized access. Please login first."
            );
        }

        if (req.user.role === ROLES.SUPER_ADMIN) {
            return next();
        }

        if (!allowedRoles.includes(req.user.role)) {
            return responseHandler.unauthorized(
                res,
                [],
                "Access denied. You don't have permission."
            );
        }

        next();
    };
};
