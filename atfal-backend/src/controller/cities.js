const City = require(`${__models}/city`);
const Park = require(`${__models}/park`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { getAccessibleCityIds, canAccessCity } = require(`${__utils}/scope`);

const MIN_NAME_LENGTH = 2;
const ALLOWED_SORT_FIELDS = ["name", "createdAt", "updatedAt"];

async function attachParkCounts(cities) {
    const cityIds = cities.map((c) => c._id);
    const counts = await Park.aggregate([
        { $match: { city: { $in: cityIds } } },
        {
            $group: {
                _id: "$city",
                total: { $sum: 1 },
                active: { $sum: { $cond: ["$isActive", 1, 0] } },
            },
        },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c]));

    return cities.map((city) => {
        const count = countMap.get(city._id.toString());
        return {
            ...city,
            parksCount: count?.total ?? 0,
            activeParksCount: count?.active ?? 0,
        };
    });
}

function findByNameCaseInsensitive(name) {
    return new RegExp(`^${escapeRegex(name)}$`, "i");
}

exports.createCity = async (req, res) => {
    try {
        const { name, isActive } = req.body || {};
        const trimmedName = typeof name === "string" ? name.trim() : "";

        if (trimmedName.length < MIN_NAME_LENGTH) {
            return responseHandler.validationError(
                res,
                [`City name must be at least ${MIN_NAME_LENGTH} characters.`],
                "Validation failed."
            );
        }

        const existing = await City.findOne({ name: findByNameCaseInsensitive(trimmedName) });
        if (existing) {
            return responseHandler.validationError(
                res,
                ["A city with this name already exists."],
                "Validation failed."
            );
        }

        const city = await City.create({
            name: trimmedName,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });
        return responseHandler.success(
            res,
            { city: { ...city.toObject(), parksCount: 0, activeParksCount: 0 } },
            "City created successfully.",
            201
        );
    } catch (error) {
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A city with this name already exists."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.listCities = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, status, sortBy, sortOrder } = req.query;

        const filter = {};
        if (search && typeof search === "string" && search.trim()) {
            filter.name = new RegExp(escapeRegex(search.trim()), "i");
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;
        // Scoped roles (e.g. a Masool) only ever see their own Cities.
        const accessibleCityIds = await getAccessibleCityIds(req.scope);
        if (accessibleCityIds !== null) filter._id = { $in: accessibleCityIds };

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "name";
        const sortDirection = sortOrder === "desc" ? -1 : 1;

        const [cities, total] = await Promise.all([
            City.find(filter)
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            City.countDocuments(filter),
        ]);

        const citiesWithCounts = await attachParkCounts(cities);

        return responseHandler.success(
            res,
            {
                cities: citiesWithCounts,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Cities fetched successfully."
        );
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

exports.getCity = async (req, res) => {
    try {
        const city = await City.findById(req.params.id).lean();
        // Out-of-scope reads get the same "not found" as a missing City, so
        // existence isn't leaked across scopes.
        if (!city || !(await canAccessCity(req.scope, city._id))) {
            return responseHandler.notFound(res, "City not found.");
        }
        const [withCounts] = await attachParkCounts([city]);
        return responseHandler.success(res, { city: withCounts }, "City fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "City not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateCity = async (req, res) => {
    try {
        const { name } = req.body || {};
        if (name === undefined) {
            return responseHandler.validationError(res, ["Nothing to update."], "Validation failed.");
        }

        const trimmedName = typeof name === "string" ? name.trim() : "";
        if (trimmedName.length < MIN_NAME_LENGTH) {
            return responseHandler.validationError(
                res,
                [`City name must be at least ${MIN_NAME_LENGTH} characters.`],
                "Validation failed."
            );
        }

        const city = await City.findById(req.params.id);
        if (!city) {
            return responseHandler.notFound(res, "City not found.");
        }

        if (trimmedName.toLowerCase() !== city.name.toLowerCase()) {
            const existing = await City.findOne({
                _id: { $ne: city._id },
                name: findByNameCaseInsensitive(trimmedName),
            });
            if (existing) {
                return responseHandler.validationError(
                    res,
                    ["A city with this name already exists."],
                    "Validation failed."
                );
            }
        }

        city.name = trimmedName;
        await city.save();

        const [withCounts] = await attachParkCounts([city.toObject()]);
        return responseHandler.success(res, { city: withCounts }, "City updated successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "City not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A city with this name already exists."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.setCityStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        const city = await City.findById(req.params.id);
        if (!city) {
            return responseHandler.notFound(res, "City not found.");
        }

        city.isActive = isActive;
        await city.save();

        const [withCounts] = await attachParkCounts([city.toObject()]);
        return responseHandler.success(
            res,
            { city: withCounts },
            `City ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "City not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deleteCity = async (req, res) => {
    try {
        const city = await City.findById(req.params.id);
        if (!city) {
            return responseHandler.notFound(res, "City not found.");
        }

        const parksCount = await Park.countDocuments({ city: city._id });
        if (parksCount > 0) {
            return responseHandler.validationError(
                res,
                ["This city still has parks assigned to it. Remove or reassign its parks before deleting."],
                "Action not allowed."
            );
        }

        await city.deleteOne();
        return responseHandler.success(res, {}, "City deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "City not found.");
        }
        return responseHandler.error(res, error);
    }
};
