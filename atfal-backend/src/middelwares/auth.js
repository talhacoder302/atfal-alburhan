const User = require(`${__models}/users`);
const { verifyToken, COOKIE_NAME } = require(`${__utils}/jwt`);
const { responseHandler } = require(`${__utils}/responseHandler`);

exports.authenticate = async (req, res, next) => {
    try {
        const bearer = req.headers.authorization;
        const token =
            req.cookies?.[COOKIE_NAME] ||
            (bearer && bearer.startsWith("Bearer ") ? bearer.split(" ")[1] : null);

        if (!token) {
            return responseHandler.unauthenticate(res, [], "Authentication required. Please log in.");
        }

        let decoded;
        try {
            decoded = verifyToken(token);
        } catch (err) {
            return responseHandler.unauthenticate(res, [], "Invalid or expired session. Please log in again.");
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return responseHandler.unauthenticate(res, [], "User no longer exists.");
        }

        if (!user.isActive) {
            return responseHandler.unauthorized(res, [], "Your account is inactive. Contact administrator.");
        }

        req.user = user;
        next();
    } catch (error) {
        return responseHandler.error(res, error);
    }
};
