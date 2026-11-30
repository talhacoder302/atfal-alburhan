const City = require(`${__models}/city`);
const CityMasoolAssignment = require(`${__models}/cityMasoolAssignment`);
const User = require(`${__models}/users`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { ROLES } = require(`${__utils}/roles`);

async function listAssignedCitiesFor(userId) {
    const assignments = await CityMasoolAssignment.find({ user: userId })
        .populate({ path: "city", select: "name isActive" })
        .sort({ createdAt: 1 })
        .lean();
    return assignments.filter((a) => a.city).map((a) => a.city);
}

exports.listAssignedCities = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }
        const cities = await listAssignedCitiesFor(id);
        return responseHandler.success(res, { cities }, "Assigned cities fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.assignCity = async (req, res) => {
    try {
        const { id } = req.params;
        const { city } = req.body || {};

        if (!city || typeof city !== "string") {
            return responseHandler.validationError(res, ["City is required."], "Validation failed.");
        }
        if (id === req.user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["You cannot assign cities to your own account."],
                "Action not allowed."
            );
        }

        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }
        if (user.role !== ROLES.MASOOL) {
            return responseHandler.validationError(
                res,
                ["City assignments only apply to users with the Masool role."],
                "Validation failed."
            );
        }

        const cityDoc = await City.findById(city);
        if (!cityDoc) {
            return responseHandler.validationError(res, ["Selected city was not found."], "Validation failed.");
        }

        const existing = await CityMasoolAssignment.findOne({ user: id, city: cityDoc._id });
        if (existing) {
            return responseHandler.validationError(
                res,
                ["This city is already assigned to this user."],
                "Validation failed."
            );
        }

        await CityMasoolAssignment.create({ user: id, city: cityDoc._id });
        const cities = await listAssignedCitiesFor(id);
        return responseHandler.success(res, { cities }, "City assigned successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["This city is already assigned to this user."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.removeCity = async (req, res) => {
    try {
        const { id, cityId } = req.params;

        if (id === req.user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["You cannot change your own city assignments."],
                "Action not allowed."
            );
        }

        const user = await User.findById(id);
        if (!user) {
            return responseHandler.notFound(res, "User not found.");
        }

        const assignment = await CityMasoolAssignment.findOneAndDelete({ user: id, city: cityId });
        if (!assignment) {
            return responseHandler.notFound(res, "This city is not assigned to this user.");
        }

        const cities = await listAssignedCitiesFor(id);
        return responseHandler.success(res, { cities }, "City removed successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "User not found.");
        }
        return responseHandler.error(res, error);
    }
};
