const Attendance = require(`${__models}/attendance`);
const City = require(`${__models}/city`);
const Class = require(`${__models}/class`);
const ClassDate = require(`${__models}/classDate`);
const Group = require(`${__models}/group`);
const Park = require(`${__models}/park`);
const Student = require(`${__models}/student`);
const User = require(`${__models}/users`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { ROLES } = require(`${__utils}/roles`);
const GroupMurabbi = require(`${__models}/groupMurabbi`);
const MurabbiMuawin = require(`${__models}/murabbiMuawin`);
const { getAccessibleParkIds, getAccessibleGroupIds } = require(`${__utils}/scope`);

const RECENT_SESSIONS_LIMIT = 8;
const GROUP_COMPARISON_LIMIT = 8;

/**
 * Optional ?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD -> a Mongo date range, or
 * null when neither is given (meaning "all-time", no filter).
 */
function resolveDateRange(query) {
    const { startDate, endDate } = query || {};
    const range = {};
    if (typeof startDate === "string" && startDate) {
        const start = new Date(`${startDate}T00:00:00.000`);
        if (!Number.isNaN(start.getTime())) range.$gte = start;
    }
    if (typeof endDate === "string" && endDate) {
        const end = new Date(`${endDate}T23:59:59.999`);
        if (!Number.isNaN(end.getTime())) range.$lte = end;
    }
    return Object.keys(range).length ? range : null;
}

/**
 * Resolves a date range into the concrete set of ClassDate ids it covers, so
 * every stats query is anchored to actual scheduled session dates rather than
 * when the Attendance row happened to be written. Returns undefined when there
 * is no range at all (meaning "don't filter by classDate").
 */
async function getClassDateIdsForRange(range) {
    if (!range) return undefined;
    return ClassDate.find({ date: range }).distinct("_id");
}

/** Attendance docs only ever exist once a session has actually been taken, so
 * matching against the Attendance collection (never ClassDate directly) is what
 * keeps un-taken / future sessions out of every calculation for free. */
async function getStatusSummary(matchStage) {
    const results = await Attendance.aggregate([{ $match: matchStage }, { $group: { _id: "$status", count: { $sum: 1 } } }]);
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const r of results) {
        if (r._id === "PRESENT") present = r.count;
        else if (r._id === "ABSENT") absent = r.count;
        else if (r._id === "LEAVE") leave = r.count;
    }
    const totalSessions = present + absent + leave;
    const percentage = totalSessions > 0 ? Math.round((present / totalSessions) * 1000) / 10 : 0;
    return { present, absent, leave, totalSessions, percentage };
}

/** Per-day present/absent/leave/percentage trend, via a single aggregation
 * (one $lookup into classdates for the real session date, no N+1 queries). */
async function getTrend(matchStage) {
    const results = await Attendance.aggregate([
        { $match: matchStage },
        { $lookup: { from: "classdates", localField: "classDate", foreignField: "_id", as: "cd" } },
        { $unwind: "$cd" },
        {
            $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$cd.date" } },
                present: { $sum: { $cond: [{ $eq: ["$status", "PRESENT"] }, 1, 0] } },
                absent: { $sum: { $cond: [{ $eq: ["$status", "ABSENT"] }, 1, 0] } },
                leave: { $sum: { $cond: [{ $eq: ["$status", "LEAVE"] }, 1, 0] } },
            },
        },
        { $sort: { _id: 1 } },
    ]);
    return results.map((r) => {
        const totalSessions = r.present + r.absent + r.leave;
        const percentage = totalSessions > 0 ? Math.round((r.present / totalSessions) * 1000) / 10 : 0;
        return { date: r._id, present: r.present, absent: r.absent, leave: r.leave, percentage };
    });
}

function buildClassDateFilter(classDateIds) {
    return classDateIds !== undefined ? { classDate: { $in: classDateIds } } : {};
}

exports.getOverview = async (req, res) => {
    try {
        const range = resolveDateRange(req.query);
        const classDateIds = await getClassDateIdsForRange(range);
        const baseFilter = buildClassDateFilter(classDateIds);

        // Scope every count and aggregation to the caller's accessible Parks —
        // a no-op for SUPER_ADMIN, since accessibleParkIds is then null.
        const accessibleParkIds = await getAccessibleParkIds(req.scope);
        const isScoped = accessibleParkIds !== null;
        const parkCountFilter = isScoped ? { _id: { $in: accessibleParkIds } } : {};
        const groupCountFilter = isScoped ? { park: { $in: accessibleParkIds } } : {};
        const accessibleGroupIdsForCounts = isScoped
            ? await Group.find(groupCountFilter).distinct("_id")
            : null;
        if (isScoped) {
            const accessibleClassIds = await Class.find({ park: { $in: accessibleParkIds } }).distinct("_id");
            baseFilter.class = { $in: accessibleClassIds };
        }

        const [cities, parks, groups, activeAtfal, murabbi, muawin] = await Promise.all([
            isScoped ? Park.find(parkCountFilter).distinct("city").then((ids) => ids.length) : City.countDocuments(),
            Park.countDocuments(parkCountFilter),
            Group.countDocuments(groupCountFilter),
            Student.countDocuments({
                isActive: true,
                isDeleted: { $ne: true },
                ...(accessibleGroupIdsForCounts ? { group: { $in: accessibleGroupIdsForCounts } } : {}),
            }),
            isScoped
                ? GroupMurabbi.find({ group: { $in: accessibleGroupIdsForCounts }, isActive: true })
                      .distinct("murabbi")
                      .then((ids) => ids.length)
                : User.countDocuments({ role: ROLES.MURABBI, isActive: true }),
            isScoped
                ? MurabbiMuawin.find({ group: { $in: accessibleGroupIdsForCounts }, isActive: true })
                      .distinct("muawin")
                      .then((ids) => ids.length)
                : User.countDocuments({ role: ROLES.MUAWIN, isActive: true }),
        ]);

        const [attendance, trend] = await Promise.all([getStatusSummary(baseFilter), getTrend(baseFilter)]);

        const recentAgg = await Attendance.aggregate([
            { $match: baseFilter },
            {
                $group: {
                    _id: "$classDate",
                    class: { $first: "$class" },
                    present: { $sum: { $cond: [{ $eq: ["$status", "PRESENT"] }, 1, 0] } },
                    absent: { $sum: { $cond: [{ $eq: ["$status", "ABSENT"] }, 1, 0] } },
                    leave: { $sum: { $cond: [{ $eq: ["$status", "LEAVE"] }, 1, 0] } },
                },
            },
            { $lookup: { from: "classdates", localField: "_id", foreignField: "_id", as: "cd" } },
            { $unwind: "$cd" },
            { $sort: { "cd.date": -1 } },
            { $limit: RECENT_SESSIONS_LIMIT },
        ]);

        const recentClassIds = recentAgg.map((r) => r.class);
        const recentClasses = await Class.find({ _id: { $in: recentClassIds } })
            .select("name park")
            .populate({ path: "park", select: "name city", populate: { path: "city", select: "name" } })
            .lean();
        const classesById = new Map(recentClasses.map((c) => [c._id.toString(), c]));

        const recentSessions = recentAgg.map((r) => {
            const classDoc = classesById.get(r.class.toString());
            const totalAtfal = r.present + r.absent + r.leave;
            const percentage = totalAtfal > 0 ? Math.round((r.present / totalAtfal) * 1000) / 10 : 0;
            return {
                classDateId: r._id,
                date: r.cd.date,
                class: classDoc ? { _id: classDoc._id, name: classDoc.name } : null,
                park: classDoc?.park
                    ? {
                          _id: classDoc.park._id,
                          name: classDoc.park.name,
                          city: classDoc.park.city ? { _id: classDoc.park.city._id, name: classDoc.park.city.name } : null,
                      }
                    : null,
                totalAtfal,
                present: r.present,
                absent: r.absent,
                leave: r.leave,
                percentage,
            };
        });

        const groupAgg = await Attendance.aggregate([
            { $match: baseFilter },
            {
                $group: {
                    _id: "$group",
                    present: { $sum: { $cond: [{ $eq: ["$status", "PRESENT"] }, 1, 0] } },
                    absent: { $sum: { $cond: [{ $eq: ["$status", "ABSENT"] }, 1, 0] } },
                    leave: { $sum: { $cond: [{ $eq: ["$status", "LEAVE"] }, 1, 0] } },
                },
            },
        ]);
        const groupDocs = await Group.find({ _id: { $in: groupAgg.map((g) => g._id) } })
            .select("name park")
            .populate({ path: "park", select: "name city", populate: { path: "city", select: "name" } })
            .lean();
        const groupsById = new Map(groupDocs.map((g) => [g._id.toString(), g]));

        const groupComparison = groupAgg
            .map((g) => {
                const groupDoc = groupsById.get(g._id.toString());
                if (!groupDoc) return null;
                const totalSessions = g.present + g.absent + g.leave;
                const percentage = totalSessions > 0 ? Math.round((g.present / totalSessions) * 1000) / 10 : 0;
                return {
                    groupId: groupDoc._id,
                    groupName: groupDoc.name,
                    parkId: groupDoc.park?._id ?? null,
                    parkName: groupDoc.park?.name ?? null,
                    cityId: groupDoc.park?.city?._id ?? null,
                    present: g.present,
                    absent: g.absent,
                    leave: g.leave,
                    totalSessions,
                    percentage,
                };
            })
            .filter(Boolean)
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, GROUP_COMPARISON_LIMIT);

        return responseHandler.success(
            res,
            {
                counts: { cities, parks, groups, activeAtfal, murabbi, muawin },
                attendance,
                recentSessions,
                trend,
                groupComparison,
            },
            "Overview analytics fetched successfully."
        );
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

exports.getStudentAnalytics = async (req, res) => {
    try {
        const { id } = req.params;
        const student = await Student.findById(id).populate({
            path: "group",
            select: "name isActive park",
            populate: { path: "park", select: "name isActive city", populate: { path: "city", select: "name" } },
        });
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        const range = resolveDateRange(req.query);
        const classDateIds = await getClassDateIdsForRange(range);
        const baseFilter = { student: student._id, ...buildClassDateFilter(classDateIds) };

        const summary = await getStatusSummary(baseFilter);

        const records = await Attendance.find(baseFilter)
            .populate("classDate", "date")
            .populate({ path: "class", select: "name park", populate: { path: "park", select: "name" } })
            .lean();

        const history = records
            .filter((r) => r.classDate && r.class)
            .map((r) => ({
                classDateId: r.classDate._id,
                date: r.classDate.date,
                class: { _id: r.class._id, name: r.class.name },
                park: r.class.park ? { _id: r.class.park._id, name: r.class.park.name } : null,
                status: r.status,
            }))
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        return responseHandler.success(
            res,
            { student: student.toObject(), summary, history },
            "Student analytics fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.getGroupAnalytics = async (req, res) => {
    try {
        const { id } = req.params;
        const group = await Group.findById(id).populate({
            path: "park",
            select: "name isActive city",
            populate: { path: "city", select: "name" },
        });
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        const range = resolveDateRange(req.query);
        const classDateIds = await getClassDateIdsForRange(range);
        // Scoped by the group snapshot already stored on each Attendance row, so a
        // later move to another group never rewrites this group's historical stats.
        const baseFilter = { group: group._id, ...buildClassDateFilter(classDateIds) };

        const [totalAtfal, summary, trend] = await Promise.all([
            Student.countDocuments({ group: group._id, isActive: true, isDeleted: { $ne: true } }),
            getStatusSummary(baseFilter),
            getTrend(baseFilter),
        ]);

        return responseHandler.success(
            res,
            { group: group.toObject(), totalAtfal, summary, trend },
            "Group analytics fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.getParkAnalytics = async (req, res) => {
    try {
        const { id } = req.params;
        const park = await Park.findById(id).populate("city", "name isActive");
        if (!park) {
            return responseHandler.notFound(res, "Park not found.");
        }

        const range = resolveDateRange(req.query);
        const classDateIds = await getClassDateIdsForRange(range);

        const [groupIds, classIds] = await Promise.all([
            Group.find({ park: park._id }).distinct("_id"),
            Class.find({ park: park._id, isDeleted: { $ne: true } }).distinct("_id"),
        ]);

        const baseFilter = { class: { $in: classIds }, ...buildClassDateFilter(classDateIds) };

        const [totalActiveAtfal, summary] = await Promise.all([
            Student.countDocuments({ group: { $in: groupIds }, isActive: true, isDeleted: { $ne: true } }),
            getStatusSummary(baseFilter),
        ]);

        return responseHandler.success(
            res,
            {
                park: park.toObject(),
                totalGroups: groupIds.length,
                totalActiveAtfal,
                totalClasses: classIds.length,
                summary,
            },
            "Park analytics fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Park not found.");
        }
        return responseHandler.error(res, error);
    }
};
