const Park = require(`${__models}/park`);
const ParkAdminAssignment = require(`${__models}/parkAdminAssignment`);
const User = require(`${__models}/users`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { ROLES } = require(`${__utils}/roles`);

async function listAssignedParksFor(userId) {
    const assignments = await ParkAdminAssignment.find({ user: userId })
        .populate({ path: "park", select: "name isActive city", populate: { path: "city", select: "name" } })
        .sort({ createdAt: 1 })
        .lean();
    return assignments.filter((a) => a.park).map((a) => a.park);
}

exports.listAssignedParksFor = listAssignedParksFor;

exports.listAssignedParks = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }
        const parks = await listAssignedParksFor(id);
        return responseHandler.success(res, { parks }, "Assigned parks fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.assignPark = async (req, res) => {
    try {
        const { id } = req.params;
        const { park } = req.body || {};

        if (!park || typeof park !== "string") {
            return responseHandler.validationError(res, ["Park is required."], "Validation failed.");
        }
        if (id === req.user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["You cannot assign parks to your own account."],
                "Action not allowed."
            );
        }

        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }
        if (user.role !== ROLES.PARK_ADMIN) {
            return responseHandler.validationError(
                res,
                ["Park assignments only apply to users with the Park Admin role."],
                "Validation failed."
            );
        }

        const parkDoc = await Park.findById(park);
        if (!parkDoc) {
            return responseHandler.validationError(res, ["Selected park was not found."], "Validation failed.");
        }

        const existing = await ParkAdminAssignment.findOne({ user: id, park: parkDoc._id });
        if (existing) {
            return responseHandler.validationError(
                res,
                ["This park is already assigned to this user."],
                "Validation failed."
            );
        }

        await ParkAdminAssignment.create({ user: id, park: parkDoc._id });
        const parks = await listAssignedParksFor(id);
        return responseHandler.success(res, { parks }, "Park assigned successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["This park is already assigned to this user."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.removePark = async (req, res) => {
    try {
        const { id, parkId } = req.params;

        if (id === req.user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["You cannot change your own park assignments."],
                "Action not allowed."
            );
        }

        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }

        const assignment = await ParkAdminAssignment.findOneAndDelete({ user: id, park: parkId });
        if (!assignment) {
            return responseHandler.notFound(res, "This park is not assigned to this user.");
        }

        const parks = await listAssignedParksFor(id);
        return responseHandler.success(res, { parks }, "Park removed successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};
