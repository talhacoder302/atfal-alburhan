const User = require(`${__models}/users`);
const ParkAdminAssignment = require(`${__models}/parkAdminAssignment`);
const CityMasoolAssignment = require(`${__models}/cityMasoolAssignment`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { ROLES, ROLE_VALUES } = require(`${__utils}/roles`);
const { escapeRegex } = require(`${__utils}/text`);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const ALLOWED_SORT_FIELDS = ["name", "email", "role", "createdAt", "updatedAt"];

function validateCreateInput({ name, email, password, role }) {
    const errors = [];
    if (!name || typeof name !== "string" || name.trim().length < 2) {
        errors.push("Name must be at least 2 characters.");
    }
    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
        errors.push("A valid email is required.");
    }
    if (!password || typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
        errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (!role || !ROLE_VALUES.includes(role)) {
        errors.push(`Role must be one of: ${ROLE_VALUES.join(", ")}.`);
    }
    return errors;
}

function validateUpdateInput({ name, email, password, role }) {
    const errors = [];
    if (name !== undefined && (typeof name !== "string" || name.trim().length < 2)) {
        errors.push("Name must be at least 2 characters.");
    }
    if (email !== undefined && (typeof email !== "string" || !EMAIL_REGEX.test(email.trim()))) {
        errors.push("A valid email is required.");
    }
    if (
        password !== undefined &&
        password !== "" &&
        (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH)
    ) {
        errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (role !== undefined && !ROLE_VALUES.includes(role)) {
        errors.push(`Role must be one of: ${ROLE_VALUES.join(", ")}.`);
    }
    return errors;
}

exports.createUser = async (req, res) => {
    try {
        const { name, email, password, role, isActive } = req.body || {};

        const errors = validateCreateInput({ name, email, password, role });
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return responseHandler.validationError(
                res,
                ["A user with this email already exists."],
                "Validation failed."
            );
        }

        const user = new User({
            name: name.trim(),
            email: normalizedEmail,
            password,
            role,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });

        await user.save();
        return responseHandler.success(res, { user: user.toJSON() }, "User created successfully.", 201);
    } catch (error) {
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A user with this email already exists."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.listUsers = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, role, status, sortBy, sortOrder } = req.query;

        const filter = {};
        if (search && typeof search === "string" && search.trim()) {
            const regex = new RegExp(escapeRegex(search.trim()), "i");
            filter.$or = [{ name: regex }, { email: regex }];
        }
        if (role && ROLE_VALUES.includes(role)) {
            filter.role = role;
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "createdAt";
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const [users, total] = await Promise.all([
            User.find(filter)
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit),
            User.countDocuments(filter),
        ]);

        return responseHandler.success(
            res,
            {
                users: users.map((u) => u.toJSON()),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Users fetched successfully."
        );
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

exports.getUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.success(res, { user: user.toJSON() }, "User fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body || {};

        const errors = validateUpdateInput({ name, email, password, role });
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }

        if (role !== undefined && role !== ROLES.SUPER_ADMIN && user.role === ROLES.SUPER_ADMIN && user.isActive) {
            const activeSuperAdmins = await User.countDocuments({ role: ROLES.SUPER_ADMIN, isActive: true });
            if (activeSuperAdmins <= 1) {
                return responseHandler.validationError(
                    res,
                    ["At least one active Super Admin is required."],
                    "Action not allowed."
                );
            }
        }

        if (email !== undefined) {
            const normalizedEmail = email.toLowerCase().trim();
            if (normalizedEmail !== user.email) {
                const existing = await User.findOne({
                    email: normalizedEmail,
                    _id: { $ne: user._id },
                });
                if (existing) {
                    return responseHandler.validationError(
                        res,
                        ["A user with this email already exists."],
                        "Validation failed."
                    );
                }
                user.email = normalizedEmail;
            }
        }

        if (name !== undefined) user.name = name.trim();
        const previousRole = user.role;
        if (role !== undefined) user.role = role;
        if (password) user.password = password;

        await user.save();

        // A user who is no longer a Park Admin shouldn't retain stale park
        // assignments — they'd otherwise dangle, unreachable through any UI.
        if (role !== undefined && previousRole === ROLES.PARK_ADMIN && role !== ROLES.PARK_ADMIN) {
            await ParkAdminAssignment.deleteMany({ user: user._id });
        }
        // Same for a Masool's city assignments.
        if (role !== undefined && previousRole === ROLES.MASOOL && role !== ROLES.MASOOL) {
            await CityMasoolAssignment.deleteMany({ user: user._id });
        }

        return responseHandler.success(res, { user: user.toJSON() }, "User updated successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A user with this email already exists."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.setUserStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        const { id } = req.params;

        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        if (id === req.user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["You cannot change the active status of your own account."],
                "Action not allowed."
            );
        }

        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }

        if (!isActive && user.role === ROLES.SUPER_ADMIN) {
            const activeSuperAdmins = await User.countDocuments({
                role: ROLES.SUPER_ADMIN,
                isActive: true,
            });
            if (activeSuperAdmins <= 1) {
                return responseHandler.validationError(
                    res,
                    ["At least one active Super Admin is required."],
                    "Action not allowed."
                );
            }
        }

        user.isActive = isActive;
        await user.save();

        return responseHandler.success(
            res,
            { user: user.toJSON() },
            `User ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (id === req.user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["You cannot delete your own account."],
                "Action not allowed."
            );
        }

        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }

        if (user.role === ROLES.SUPER_ADMIN && user.isActive) {
            const activeSuperAdmins = await User.countDocuments({
                role: ROLES.SUPER_ADMIN,
                isActive: true,
            });
            if (activeSuperAdmins <= 1) {
                return responseHandler.validationError(
                    res,
                    ["At least one active Super Admin is required."],
                    "Action not allowed."
                );
            }
        }

        await user.deleteOne();
        await ParkAdminAssignment.deleteMany({ user: user._id });
        await CityMasoolAssignment.deleteMany({ user: user._id });

        return responseHandler.success(res, {}, "User deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};
