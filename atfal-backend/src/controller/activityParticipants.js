const Activity = require(`${__models}/activity`);
const ActivityParticipant = require(`${__models}/activityParticipant`);
const Group = require(`${__models}/group`);
const Student = require(`${__models}/student`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { PARTICIPANT_STATUS_VALUES } = require(`${__utils}/activity`);

async function loadActiveActivity(id) {
    return Activity.findOne({ _id: id, isDeleted: { $ne: true } });
}

/**
 * Every active, non-deleted Atfal belonging to an active Group in the
 * activity's Park — optionally narrowed to a specific set of Groups. Mirrors
 * `getEligibleStudents` in controller/attendance.js.
 */
async function getEligibleStudentsQuery(parkId, groupIds) {
    const groupFilter = { park: parkId, isActive: true };
    if (groupIds && groupIds.length) {
        groupFilter._id = { $in: groupIds };
    }
    const eligibleGroupIds = await Group.find(groupFilter).distinct("_id");
    return { group: { $in: eligibleGroupIds }, isActive: true, isDeleted: { $ne: true } };
}

exports.getEligibleAtfal = async (req, res) => {
    try {
        const { id } = req.params;
        const activity = await loadActiveActivity(id);
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search } = req.query;

        let groupIds;
        if (typeof req.query.groups === "string" && req.query.groups.trim()) {
            groupIds = req.query.groups.split(",").map((g) => g.trim()).filter(Boolean);
            const validGroups = await Group.find({ _id: { $in: groupIds }, park: activity.park }).distinct("_id");
            if (validGroups.length !== groupIds.length) {
                return responseHandler.validationError(
                    res,
                    ["One or more selected groups do not belong to this activity's park."],
                    "Validation failed."
                );
            }
        }

        const studentFilter = await getEligibleStudentsQuery(activity.park, groupIds);

        if (search && typeof search === "string" && search.trim()) {
            const regex = new RegExp(escapeRegex(search.trim()), "i");
            studentFilter.$or = [{ name: regex }, { fatherName: regex }];
        }

        const existingParticipantIds = await ActivityParticipant.find({ activity: activity._id }).distinct(
            "student"
        );
        if (existingParticipantIds.length) {
            studentFilter._id = { $nin: existingParticipantIds };
        }

        const [students, total] = await Promise.all([
            Student.find(studentFilter)
                .populate("group", "name isActive")
                .sort({ name: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Student.countDocuments(studentFilter),
        ]);

        return responseHandler.success(
            res,
            {
                students,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Eligible Atfal fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.addParticipants = async (req, res) => {
    try {
        const { id } = req.params;
        const { students } = req.body || {};

        if (!Array.isArray(students) || students.length === 0) {
            return responseHandler.validationError(
                res,
                ["At least one student is required."],
                "Validation failed."
            );
        }

        const activity = await loadActiveActivity(id);
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        const uniqueIds = [...new Set(students.filter((s) => typeof s === "string"))];
        if (uniqueIds.length !== students.length) {
            return responseHandler.validationError(
                res,
                ["Duplicate students in the request."],
                "Validation failed."
            );
        }

        const studentDocs = await Student.find({
            _id: { $in: uniqueIds },
            isActive: true,
            isDeleted: { $ne: true },
        }).populate("group", "park isActive");

        const errors = [];
        const foundIds = new Set(studentDocs.map((s) => s._id.toString()));
        for (const requestedId of uniqueIds) {
            if (!foundIds.has(requestedId)) {
                errors.push("One or more students were not found or are inactive.");
                break;
            }
        }
        for (const student of studentDocs) {
            if (!student.group || student.group.park.toString() !== activity.park.toString()) {
                errors.push(`${student.name} does not belong to a group in this activity's park.`);
            }
        }
        if (errors.length) {
            return responseHandler.validationError(res, [...new Set(errors)], "Validation failed.");
        }

        const existing = await ActivityParticipant.find({
            activity: activity._id,
            student: { $in: uniqueIds },
        }).distinct("student");
        if (existing.length) {
            return responseHandler.validationError(
                res,
                ["One or more selected students are already participants of this activity."],
                "Validation failed."
            );
        }

        await ActivityParticipant.insertMany(
            studentDocs.map((student) => ({
                activity: activity._id,
                student: student._id,
                group: student.group._id,
                status: "REGISTERED",
            }))
        );

        return exports.listParticipants(req, res);
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["One or more selected students are already participants of this activity."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.removeParticipant = async (req, res) => {
    try {
        const { id, studentId } = req.params;
        const activity = await loadActiveActivity(id);
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        const participant = await ActivityParticipant.findOneAndDelete({
            activity: activity._id,
            student: studentId,
        });
        if (!participant) {
            return responseHandler.notFound(res, "This student is not a participant of this activity.");
        }

        return responseHandler.success(res, {}, "Participant removed successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateParticipantStatus = async (req, res) => {
    try {
        const { id, studentId } = req.params;
        const { status } = req.body || {};

        if (!PARTICIPANT_STATUS_VALUES.includes(status)) {
            return responseHandler.validationError(
                res,
                [`Status must be one of: ${PARTICIPANT_STATUS_VALUES.join(", ")}.`],
                "Validation failed."
            );
        }

        const activity = await loadActiveActivity(id);
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        const participant = await ActivityParticipant.findOne({ activity: activity._id, student: studentId });
        if (!participant) {
            return responseHandler.notFound(res, "This student is not a participant of this activity.");
        }

        participant.status = status;
        await participant.save();
        await participant.populate([
            { path: "student", select: "name fatherName" },
            { path: "group", select: "name" },
        ]);

        return responseHandler.success(res, { participant }, "Participant status updated successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.listParticipants = async (req, res) => {
    try {
        const { id } = req.params;
        const activity = await loadActiveActivity(id);
        if (!activity) {
            return responseHandler.notFound(res, "Activity not found.");
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search, group, status } = req.query;

        const filter = { activity: activity._id };
        if (group && typeof group === "string") {
            filter.group = group;
        }
        if (status && PARTICIPANT_STATUS_VALUES.includes(status)) {
            filter.status = status;
        }

        let studentIdsForSearch;
        if (search && typeof search === "string" && search.trim()) {
            const regex = new RegExp(escapeRegex(search.trim()), "i");
            studentIdsForSearch = await Student.find({ $or: [{ name: regex }, { fatherName: regex }] }).distinct(
                "_id"
            );
            filter.student = { $in: studentIdsForSearch };
        }

        const [participants, total] = await Promise.all([
            ActivityParticipant.find(filter)
                .populate("student", "name fatherName isActive")
                .populate("group", "name isActive")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            ActivityParticipant.countDocuments(filter),
        ]);

        return responseHandler.success(
            res,
            {
                participants,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Participants fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Activity not found.");
        }
        return responseHandler.error(res, error);
    }
};
