const Park = require(`${__models}/park`);
const City = require(`${__models}/city`);
const Group = require(`${__models}/group`);
const Class = require(`${__models}/class`);
const Activity = require(`${__models}/activity`);
const ParkAdminAssignment = require(`${__models}/parkAdminAssignment`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { getAccessibleParkIds } = require(`${__utils}/scope`);

const MIN_NAME_LENGTH = 2;
const ALLOWED_SORT_FIELDS = ["name", "createdAt", "updatedAt"];

function findByNameCaseInsensitive(name) {
    return new RegExp(`^${escapeRegex(name)}$`, "i");
}

async function attachGroupCounts(parks) {
    const parkIds = parks.map((p) => p._id);
    const counts = await Group.aggregate([
        { $match: { park: { $in: parkIds } } },
        {
            $group: {
                _id: "$park",
                total: { $sum: 1 },
                active: { $sum: { $cond: ["$isActive", 1, 0] } },
            },
        },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c]));

    return parks.map((park) => {
        const count = countMap.get(park._id.toString());
        return {
            ...park,
            groupsCount: count?.total ?? 0,
            activeGroupsCount: count?.active ?? 0,
        };
    });
}

exports.createPark = async (req, res) => {
    try {
        const { name, city, isActive } = req.body || {};
        const trimmedName = typeof name === "string" ? name.trim() : "";

        const errors = [];
        if (trimmedName.length < MIN_NAME_LENGTH) {
            errors.push(`Park name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (!city || typeof city !== "string") {
            errors.push("City is required.");
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const cityDoc = await City.findById(city);
        if (!cityDoc) {
            return responseHandler.validationError(res, ["Selected city was not found."], "Validation failed.");
        }

        const existing = await Park.findOne({
            city: cityDoc._id,
            name: findByNameCaseInsensitive(trimmedName),
        });
        if (existing) {
            return responseHandler.validationError(
                res,
                ["A park with this name already exists in this city."],
                "Validation failed."
            );
        }

        const park = await Park.create({
            name: trimmedName,
            city: cityDoc._id,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });

        await park.populate("city", "name isActive");
        return responseHandler.success(
            res,
            { park: { ...park.toObject(), groupsCount: 0, activeGroupsCount: 0 } },
            "Park created successfully.",
            201
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.validationError(res, ["Selected city was not found."], "Validation failed.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A park with this name already exists in this city."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.listParks = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, status, city, sortBy, sortOrder } = req.query;

        const filter = {};
        if (search && typeof search === "string" && search.trim()) {
            filter.name = new RegExp(escapeRegex(search.trim()), "i");
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;
        if (city && typeof city === "string") {
            filter.city = city;
        }

        const accessibleParkIds = await getAccessibleParkIds(req.scope);
        if (accessibleParkIds !== null) {
            filter._id = { $in: accessibleParkIds };
        }

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "name";
        const sortDirection = sortOrder === "desc" ? -1 : 1;

        const [parks, total] = await Promise.all([
            Park.find(filter)
                .populate("city", "name isActive")
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Park.countDocuments(filter),
        ]);

        const parksWithCounts = await attachGroupCounts(parks);

        return responseHandler.success(
            res,
            {
                parks: parksWithCounts,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Parks fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            // Malformed city filter id — no parks can match it.
            return responseHandler.success(
                res,
                { parks: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
                "Parks fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.getPark = async (req, res) => {
    try {
        const park = await Park.findById(req.params.id).populate("city", "name isActive");
        if (!park) {
            return responseHandler.notFound(res, "Park not found.");
        }
        const [withCounts] = await attachGroupCounts([park.toObject()]);
        return responseHandler.success(res, { park: withCounts }, "Park fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Park not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updatePark = async (req, res) => {
    try {
        const { name, city } = req.body || {};

        const errors = [];
        if (name !== undefined && (typeof name !== "string" || name.trim().length < MIN_NAME_LENGTH)) {
            errors.push(`Park name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (city !== undefined && typeof city !== "string") {
            errors.push("Invalid city.");
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const park = await Park.findById(req.params.id);
        if (!park) {
            return responseHandler.notFound(res, "Park not found.");
        }

        let targetCityId = park.city;
        if (city !== undefined) {
            const cityDoc = await City.findById(city);
            if (!cityDoc) {
                return responseHandler.validationError(res, ["Selected city was not found."], "Validation failed.");
            }
            targetCityId = cityDoc._id;
        }

        const targetName = name !== undefined ? name.trim() : park.name;
        const nameChanged = name !== undefined && targetName.toLowerCase() !== park.name.toLowerCase();
        const cityChanged = city !== undefined && targetCityId.toString() !== park.city.toString();

        if (nameChanged || cityChanged) {
            const existing = await Park.findOne({
                _id: { $ne: park._id },
                city: targetCityId,
                name: findByNameCaseInsensitive(targetName),
            });
            if (existing) {
                return responseHandler.validationError(
                    res,
                    ["A park with this name already exists in this city."],
                    "Validation failed."
                );
            }
        }

        if (name !== undefined) park.name = targetName;
        if (city !== undefined) park.city = targetCityId;
        await park.save();

        await park.populate("city", "name isActive");
        const [withCounts] = await attachGroupCounts([park.toObject()]);
        return responseHandler.success(res, { park: withCounts }, "Park updated successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Park not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A park with this name already exists in this city."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.setParkStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        const park = await Park.findById(req.params.id);
        if (!park) {
            return responseHandler.notFound(res, "Park not found.");
        }

        park.isActive = isActive;
        await park.save();

        await park.populate("city", "name isActive");
        const [withCounts] = await attachGroupCounts([park.toObject()]);
        return responseHandler.success(
            res,
            { park: withCounts },
            `Park ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Park not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deletePark = async (req, res) => {
    try {
        const park = await Park.findById(req.params.id);
        if (!park) {
            return responseHandler.notFound(res, "Park not found.");
        }

        const groupsCount = await Group.countDocuments({ park: park._id });
        if (groupsCount > 0) {
            return responseHandler.validationError(
                res,
                ["This park still has groups assigned to it. Remove or reassign its groups before deleting."],
                "Action not allowed."
            );
        }

        const classesCount = await Class.countDocuments({ park: park._id, isDeleted: { $ne: true } });
        if (classesCount > 0) {
            return responseHandler.validationError(
                res,
                ["This park still has classes assigned to it. Remove or reassign its classes before deleting."],
                "Action not allowed."
            );
        }

        const activitiesCount = await Activity.countDocuments({ park: park._id, isDeleted: { $ne: true } });
        if (activitiesCount > 0) {
            return responseHandler.validationError(
                res,
                ["This park still has activities assigned to it. Remove or reassign its activities before deleting."],
                "Action not allowed."
            );
        }

        await park.deleteOne();
        await ParkAdminAssignment.deleteMany({ park: park._id });
        return responseHandler.success(res, {}, "Park deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Park not found.");
        }
        return responseHandler.error(res, error);
    }
};
