const Class = require(`${__models}/class`);
const ClassDate = require(`${__models}/classDate`);
const Park = require(`${__models}/park`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { TIME_FORMAT_REGEX } = require(`${__utils}/time`);
const { getClassDates } = require(`${__controller}/classDates`);
const { getAccessibleParkIds, scopeParkFilter } = require(`${__utils}/scope`);

const MIN_NAME_LENGTH = 2;
const MAX_DESCRIPTION_LENGTH = 500;
const ALLOWED_SORT_FIELDS = ["name", "startTime", "createdAt", "updatedAt"];

const PARK_POPULATE = {
    path: "park",
    select: "name isActive city",
    populate: { path: "city", select: "name" },
};

function findByNameCaseInsensitive(name) {
    return new RegExp(`^${escapeRegex(name)}$`, "i");
}

function isValidTime(value) {
    return typeof value === "string" && TIME_FORMAT_REGEX.test(value);
}

/** Attaches a `datesCount` to one or many lean Class objects via a single grouped count query. */
async function attachDatesCount(classes) {
    const isArray = Array.isArray(classes);
    const list = isArray ? classes : [classes];
    if (list.length === 0) return classes;

    const ids = list.map((c) => c._id);
    const counts = await ClassDate.aggregate([
        { $match: { class: { $in: ids } } },
        { $group: { _id: "$class", total: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.total]));
    const withCounts = list.map((c) => ({ ...c, datesCount: countMap.get(c._id.toString()) ?? 0 }));

    return isArray ? withCounts : withCounts[0];
}

exports.createClass = async (req, res) => {
    try {
        const { name, park, startTime, endTime, description, isActive } = req.body || {};

        const trimmedName = typeof name === "string" ? name.trim() : "";
        const trimmedDescription = typeof description === "string" ? description.trim() : "";

        const errors = [];
        if (trimmedName.length < MIN_NAME_LENGTH) {
            errors.push(`Class name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (!park || typeof park !== "string") {
            errors.push("Park is required.");
        }
        if (!isValidTime(startTime)) {
            errors.push("Start time must be a valid time (HH:mm).");
        }
        if (!isValidTime(endTime)) {
            errors.push("End time must be a valid time (HH:mm).");
        }
        if (isValidTime(startTime) && isValidTime(endTime) && endTime <= startTime) {
            errors.push("End time must be after start time.");
        }
        if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
            errors.push(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const parkDoc = await Park.findById(park);
        if (!parkDoc) {
            return responseHandler.validationError(res, ["Selected park was not found."], "Validation failed.");
        }
        if (!parkDoc.isActive) {
            return responseHandler.validationError(
                res,
                ["Cannot add a class to an inactive park."],
                "Validation failed."
            );
        }

        const duplicate = await Class.findOne({
            park: parkDoc._id,
            isDeleted: { $ne: true },
            name: findByNameCaseInsensitive(trimmedName),
        });
        if (duplicate) {
            return responseHandler.validationError(
                res,
                ["A class with this name already exists in this park."],
                "Validation failed."
            );
        }

        const classDoc = await Class.create({
            name: trimmedName,
            park: parkDoc._id,
            startTime,
            endTime,
            description: trimmedDescription,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });
        await classDoc.populate(PARK_POPULATE);

        return responseHandler.success(
            res,
            { class: { ...classDoc.toObject(), datesCount: 0 } },
            "Class created successfully.",
            201
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.validationError(res, ["Selected park was not found."], "Validation failed.");
        }
        return responseHandler.error(res, error);
    }
};

exports.listClasses = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, status, park, city, sortBy, sortOrder } = req.query;

        const filter = { isDeleted: { $ne: true } };
        if (search && typeof search === "string" && search.trim()) {
            filter.name = new RegExp(escapeRegex(search.trim()), "i");
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;

        // Park is the direct owner; City is a convenience that resolves down
        // to the set of Parks it contains.
        let candidateParkIds = null;
        if (park && typeof park === "string") {
            candidateParkIds = [park];
        } else if (city && typeof city === "string") {
            candidateParkIds = await Park.find({ city }).distinct("_id");
        }
        // Never let a caller-supplied park/city filter override the caller's
        // actual scope — intersect the two rather than trusting the query param.
        const accessibleParkIds = await getAccessibleParkIds(req.scope);
        const parkFilter = scopeParkFilter(candidateParkIds, accessibleParkIds);
        if (parkFilter !== null) filter.park = parkFilter;

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "name";
        const sortDirection = sortOrder === "desc" ? -1 : 1;

        const [classes, total] = await Promise.all([
            Class.find(filter)
                .populate(PARK_POPULATE)
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Class.countDocuments(filter),
        ]);
        const classesWithCounts = await attachDatesCount(classes);

        return responseHandler.success(
            res,
            {
                classes: classesWithCounts,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Classes fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            // Malformed park filter id — no classes can match it.
            return responseHandler.success(
                res,
                { classes: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
                "Classes fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.getClass = async (req, res) => {
    try {
        const classDoc = await Class.findOne({ _id: req.params.id, isDeleted: { $ne: true } }).populate(
            PARK_POPULATE
        );
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }
        const dates = await getClassDates(classDoc._id);
        return responseHandler.success(
            res,
            { class: { ...classDoc.toObject(), dates, datesCount: dates.length } },
            "Class fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateClass = async (req, res) => {
    try {
        const { name, startTime, endTime, description } = req.body || {};

        const errors = [];
        if (name !== undefined && (typeof name !== "string" || name.trim().length < MIN_NAME_LENGTH)) {
            errors.push(`Class name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (startTime !== undefined && !isValidTime(startTime)) {
            errors.push("Start time must be a valid time (HH:mm).");
        }
        if (endTime !== undefined && !isValidTime(endTime)) {
            errors.push("End time must be a valid time (HH:mm).");
        }
        if (
            description !== undefined &&
            typeof description === "string" &&
            description.trim().length > MAX_DESCRIPTION_LENGTH
        ) {
            errors.push(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const classDoc = await Class.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }

        const effectiveStartTime = startTime !== undefined ? startTime : classDoc.startTime;
        const effectiveEndTime = endTime !== undefined ? endTime : classDoc.endTime;
        if (effectiveEndTime <= effectiveStartTime) {
            return responseHandler.validationError(
                res,
                ["End time must be after start time."],
                "Validation failed."
            );
        }

        if (name !== undefined) {
            const trimmedName = name.trim();
            if (trimmedName.toLowerCase() !== classDoc.name.toLowerCase()) {
                const duplicate = await Class.findOne({
                    _id: { $ne: classDoc._id },
                    park: classDoc.park,
                    isDeleted: { $ne: true },
                    name: findByNameCaseInsensitive(trimmedName),
                });
                if (duplicate) {
                    return responseHandler.validationError(
                        res,
                        ["A class with this name already exists in this park."],
                        "Validation failed."
                    );
                }
            }
            classDoc.name = trimmedName;
        }
        if (startTime !== undefined) classDoc.startTime = startTime;
        if (endTime !== undefined) classDoc.endTime = endTime;
        if (description !== undefined) {
            classDoc.description = typeof description === "string" ? description.trim() : "";
        }

        await classDoc.save();
        await classDoc.populate(PARK_POPULATE);
        const dates = await getClassDates(classDoc._id);

        return responseHandler.success(
            res,
            { class: { ...classDoc.toObject(), dates, datesCount: dates.length } },
            "Class updated successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.setClassStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        const classDoc = await Class.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }

        classDoc.isActive = isActive;
        await classDoc.save();
        await classDoc.populate(PARK_POPULATE);

        return responseHandler.success(
            res,
            { class: classDoc.toObject() },
            `Class ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deleteClass = async (req, res) => {
    try {
        const classDoc = await Class.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }

        classDoc.isDeleted = true;
        classDoc.deletedAt = new Date();
        classDoc.isActive = false;
        await classDoc.save();

        return responseHandler.success(res, {}, "Class deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        return responseHandler.error(res, error);
    }
};
