const Activity = require(`${__models}/activity`);
const ActivityParticipant = require(`${__models}/activityParticipant`);
const Park = require(`${__models}/park`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { TIME_FORMAT_REGEX } = require(`${__utils}/time`);
const { ACTIVITY_TYPE_VALUES } = require(`${__utils}/activity`);
const { getAccessibleParkIds, scopeParkFilter } = require(`${__utils}/scope`);

const MIN_NAME_LENGTH = 2;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_LOCATION_LENGTH = 200;
const ALLOWED_SORT_FIELDS = ["name", "date", "createdAt", "updatedAt"];

const PARK_POPULATE = {
    path: "park",
    select: "name isActive city",
    populate: { path: "city", select: "name" },
};

function pushErrorIf(errors, condition, message) {
    if (condition) errors.push(message);
}

function isValidTime(value) {
    return value === undefined || value === "" || (typeof value === "string" && TIME_FORMAT_REGEX.test(value));
}

function parseCalendarDate(value) {
    if (!value || typeof (value) !== "string") return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

/** Attaches a `participantCount` to one or many lean Activity objects via a single grouped count query. */
async function attachParticipantCounts(activities) {
    const isArray = Array.isArray(activities);
    const list = isArray ? activities : [activities];
    if (list.length === 0) return activities;

    const ids = list.map((a) => a._id);
    const counts = await ActivityParticipant.aggregate([
        { $match: { activity: { $in: ids } } },
        { $group: { _id: "$activity", total: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.total]));
    const withCounts = list.map((a) => ({ ...a, participantCount: countMap.get(a._id.toString()) ?? 0 }));

    return isArray ? withCounts : withCounts[0];
}

/** The distinct set of Groups among an activity's current participants, with a per-group count. */
async function getGroupsRollup(activityId) {
    const rows = await ActivityParticipant.aggregate([
        { $match: { activity: activityId } },
        { $group: { _id: "$group", participantCount: { $sum: 1 } } },
        {
            $lookup: {
                from: "groups",
                localField: "_id",
                foreignField: "_id",
                as: "group",
            },
        },
        { $unwind: "$group" },
        { $sort: { "group.name": 1 } },
        {
            $project: {
                _id: "$group._id",
                name: "$group.name",
                isActive: "$group.isActive",
                participantCount: 1,
            },
        },
    ]);
    return rows;
}

exports.createActivity = async (req, res) => {
    try {
        const { name, activityType, date, startTime, endTime, park, location, description, isActive } =
            req.body || {};

        const trimmedName = typeof name === "string" ? name.trim() : "";
        const trimmedLocation = typeof location === "string" ? location.trim() : "";
        const trimmedDescription = typeof description === "string" ? description.trim() : "";
        const parsedDate = parseCalendarDate(date);

        const errors = [];
        pushErrorIf(errors, trimmedName.length < MIN_NAME_LENGTH, `Activity name must be at least ${MIN_NAME_LENGTH} characters.`);
        pushErrorIf(errors, !ACTIVITY_TYPE_VALUES.includes(activityType), `Activity type must be one of: ${ACTIVITY_TYPE_VALUES.join(", ")}.`);
        pushErrorIf(errors, !parsedDate, "A valid date is required.");
        pushErrorIf(errors, !park || typeof park !== "string", "Park is required.");
        pushErrorIf(errors, !isValidTime(startTime), "Start time must be a valid time (HH:mm).");
        pushErrorIf(errors, !isValidTime(endTime), "End time must be a valid time (HH:mm).");
        if (isValidTime(startTime) && isValidTime(endTime) && startTime && endTime && endTime <= startTime) {
            errors.push("End time must be after start time.");
        }
        pushErrorIf(errors, trimmedLocation.length > MAX_LOCATION_LENGTH, `Location must be at most ${MAX_LOCATION_LENGTH} characters.`);
        pushErrorIf(errors, trimmedDescription.length > MAX_DESCRIPTION_LENGTH, `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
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
                ["Cannot add an activity to an inactive park."],
                "Validation failed."
            );
        }

        const activity = await Activity.create({
            name: trimmedName,
            activityType,
            date: parsedDate,
            startTime: startTime || "",
            endTime: endTime || "",
            park: parkDoc._id,
            location: trimmedLocation,
            description: trimmedDescription,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });
        await activity.populate(PARK_POPULATE);

        return responseHandler.success(
            res,
            { activity: { ...activity.toObject(), participantCount: 0 } },
            "Activity created successfully.",
            201
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.validationError(res, ["Selected park was not found."], "Validation failed.");
        }
        return responseHandler.error(res, error);
    }
};

exports.listActivities = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, activityType, status, park, city, when, sortBy, sortOrder } = req.query;

        const filter = { isDeleted: { $ne: true } };
        if (search && typeof search === "string" && search.trim()) {
            filter.name = new RegExp(escapeRegex(search.trim()), "i");
        }
        if (activityType && ACTIVITY_TYPE_VALUES.includes(activityType)) {
            filter.activityType = activityType;
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;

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

        if (when === "upcoming" || when === "past") {
            const startOfToday = new Date();
            startOfToday.setHours(0, 0, 0, 0);
            filter.date = when === "upcoming" ? { $gte: startOfToday } : { $lt: startOfToday };
        }

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "date";
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const [activities, total] = await Promise.all([
            Activity.find(filter)
                .populate(PARK_POPULATE)
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Activity.countDocuments(filter),
        ]);
        const activitiesWithCounts = await attachParticipantCounts(activities);

        return responseHandler.success(
            res,
            {
                activities: activitiesWithCounts,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Activities fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.success(
                res,
                { activities: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
                "Activities fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.getActivity = async (req, res) => {
    try {
        const activity = await Activity.findOne({ _id: req.params.id, isDeleted: { $ne: true } }).populate(
            PARK_POPULATE
        );
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }
        const [[withCount], groups] = await Promise.all([
            attachParticipantCounts([activity.toObject()]),
            getGroupsRollup(activity._id),
        ]);

        return responseHandler.success(
            res,
            { activity: { ...withCount, groups } },
            "Activity fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateActivity = async (req, res) => {
    try {
        const { name, activityType, date, startTime, endTime, location, description } = req.body || {};

        const errors = [];
        if (name !== undefined && (typeof name !== "string" || name.trim().length < MIN_NAME_LENGTH)) {
            errors.push(`Activity name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (activityType !== undefined && !ACTIVITY_TYPE_VALUES.includes(activityType)) {
            errors.push(`Activity type must be one of: ${ACTIVITY_TYPE_VALUES.join(", ")}.`);
        }
        let parsedDate;
        if (date !== undefined) {
            parsedDate = parseCalendarDate(date);
            if (!parsedDate) errors.push("A valid date is required.");
        }
        if (startTime !== undefined && !isValidTime(startTime)) {
            errors.push("Start time must be a valid time (HH:mm).");
        }
        if (endTime !== undefined && !isValidTime(endTime)) {
            errors.push("End time must be a valid time (HH:mm).");
        }
        if (
            location !== undefined &&
            typeof location === "string" &&
            location.trim().length > MAX_LOCATION_LENGTH
        ) {
            errors.push(`Location must be at most ${MAX_LOCATION_LENGTH} characters.`);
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

        const activity = await Activity.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        const effectiveStartTime = startTime !== undefined ? startTime : activity.startTime;
        const effectiveEndTime = endTime !== undefined ? endTime : activity.endTime;
        if (effectiveStartTime && effectiveEndTime && effectiveEndTime <= effectiveStartTime) {
            return responseHandler.validationError(
                res,
                ["End time must be after start time."],
                "Validation failed."
            );
        }

        if (name !== undefined) activity.name = name.trim();
        if (activityType !== undefined) activity.activityType = activityType;
        if (date !== undefined) activity.date = parsedDate;
        if (startTime !== undefined) activity.startTime = startTime;
        if (endTime !== undefined) activity.endTime = endTime;
        if (location !== undefined) activity.location = typeof location === "string" ? location.trim() : "";
        if (description !== undefined) {
            activity.description = typeof description === "string" ? description.trim() : "";
        }

        await activity.save();
        await activity.populate(PARK_POPULATE);
        const [[withCount], groups] = await Promise.all([
            attachParticipantCounts([activity.toObject()]),
            getGroupsRollup(activity._id),
        ]);

        return responseHandler.success(
            res,
            { activity: { ...withCount, groups } },
            "Activity updated successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.setActivityStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        const activity = await Activity.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        activity.isActive = isActive;
        await activity.save();
        await activity.populate(PARK_POPULATE);
        const [withCount] = await attachParticipantCounts([activity.toObject()]);

        return responseHandler.success(
            res,
            { activity: withCount },
            `Activity ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deleteActivity = async (req, res) => {
    try {
        const activity = await Activity.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        activity.isDeleted = true;
        activity.deletedAt = new Date();
        activity.isActive = false;
        await activity.save();

        return responseHandler.success(res, {}, "Activity deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};
