const ActivityParticipant = require(`${__models}/activityParticipant`);
const Group = require(`${__models}/group`);
const Student = require(`${__models}/student`);
const StudentGroupHistory = require(`${__models}/studentGroupHistory`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { getGroupTeam } = require(`${__controller}/groupTeam`);

const GROUP_POPULATE = {
    path: "group",
    select: "name isActive park",
    populate: { path: "park", select: "name isActive city", populate: { path: "city", select: "name" } },
};

const HISTORY_PARK_POPULATE = { path: "park", select: "name city", populate: { path: "city", select: "name" } };

/**
 * Called by students.js's moveStudent once a move is saved. Keeps a durable
 * trail of a student's group stints so a later move never erases where they
 * used to be — mirrors the same "snapshot, don't overwrite" philosophy the
 * Attendance system already uses for its own `group` field.
 */
async function recordMoveHistory(student, previousGroupDoc, newGroupDoc) {
    const now = new Date();
    const existingCount = await StudentGroupHistory.countDocuments({ student: student._id });

    if (existingCount === 0 && previousGroupDoc) {
        // First move ever recorded for this student — backfill the stint they
        // were already in (since creation) before closing it out below.
        await StudentGroupHistory.create({
            student: student._id,
            group: previousGroupDoc._id,
            park: previousGroupDoc.park,
            fromDate: student.createdAt,
            toDate: now,
        });
    } else {
        await StudentGroupHistory.updateMany(
            { student: student._id, toDate: null },
            { $set: { toDate: now } }
        );
    }

    await StudentGroupHistory.create({
        student: student._id,
        group: newGroupDoc._id,
        park: newGroupDoc.park,
        fromDate: now,
        toDate: null,
    });
}

exports.recordMoveHistory = recordMoveHistory;

exports.getProfile = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.params.id, isDeleted: { $ne: true } }).populate(
            GROUP_POPULATE
        );
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        const [team, activitiesCount] = await Promise.all([
            getGroupTeam(student.group._id),
            ActivityParticipant.countDocuments({ student: student._id }),
        ]);

        return responseHandler.success(
            res,
            { student: student.toObject(), team, activitiesCount },
            "Student profile fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.getStudentActivities = async (req, res) => {
    try {
        const { id } = req.params;
        const student = await Student.findOne({ _id: id, isDeleted: { $ne: true } });
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

        const [rows, total] = await Promise.all([
            ActivityParticipant.find({ student: id })
                .populate({
                    path: "activity",
                    select: "name activityType date park isDeleted",
                    populate: { path: "park", select: "name" },
                })
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            ActivityParticipant.countDocuments({ student: id }),
        ]);

        const activities = rows
            .filter((r) => r.activity && !r.activity.isDeleted)
            .map((r) => ({
                participantId: r._id,
                activity: { _id: r.activity._id, name: r.activity.name, activityType: r.activity.activityType, date: r.activity.date },
                park: r.activity.park ? { _id: r.activity.park._id, name: r.activity.park.name } : null,
                status: r.status,
            }));

        return responseHandler.success(
            res,
            {
                activities,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Student activity history fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.getGroupHistory = async (req, res) => {
    try {
        const { id } = req.params;
        const student = await Student.findOne({ _id: id, isDeleted: { $ne: true } }).populate(GROUP_POPULATE);
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        const rows = await StudentGroupHistory.find({ student: id })
            .sort({ fromDate: -1 })
            .populate({ path: "group", select: "name isActive" })
            .populate(HISTORY_PARK_POPULATE)
            .lean();

        if (rows.length === 0) {
            // Pre-Phase-11 student who has never moved — nothing was ever
            // recorded, so synthesize their single current stint from what we
            // already know (their live group, since they were created).
            const currentGroup = student.group;
            return responseHandler.success(
                res,
                {
                    history: [
                        {
                            _id: null,
                            group: { _id: currentGroup._id, name: currentGroup.name, isActive: currentGroup.isActive },
                            park: currentGroup.park,
                            fromDate: student.createdAt,
                            toDate: null,
                        },
                    ],
                },
                "Student group history fetched successfully."
            );
        }

        return responseHandler.success(res, { history: rows }, "Student group history fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};
