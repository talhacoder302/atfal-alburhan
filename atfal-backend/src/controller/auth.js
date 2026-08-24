const User = require(`${__models}/users`);
const { signToken, COOKIE_NAME, COOKIE_MAX_AGE } = require(`${__utils}/jwt`);
const { responseHandler } = require(`${__utils}/responseHandler`);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: COOKIE_MAX_AGE,
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body || {};

        const errors = [];
        if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            errors.push("A valid email is required.");
        }
        if (!password || typeof password !== "string") {
            errors.push("Password is required.");
        }

        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");

        if (!user) {
            return responseHandler.unauthenticate(res, [], "Invalid email or password.");
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return responseHandler.unauthenticate(res, [], "Invalid email or password.");
        }

        if (!user.isActive) {
            return responseHandler.unauthorized(res, [], "Your account is inactive. Contact administrator.");
        }

        const token = signToken({ id: user._id.toString(), role: user.role });

        res.cookie(COOKIE_NAME, token, cookieOptions);

        return responseHandler.success(res, { user: user.toJSON() }, "Login successful.");
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

exports.me = async (req, res) => {
    try {
        return responseHandler.success(res, { user: req.user.toJSON() }, "User fetched successfully.");
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

exports.logout = async (req, res) => {
    try {
        res.clearCookie(COOKIE_NAME, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
        });
        return responseHandler.success(res, {}, "Logout successful.");
    } catch (error) {
        return responseHandler.error(res, error);
    }
};
