const mongoose = require("mongoose");
const Student = require(`${__models}/student`);
const Group = require(`${__models}/group`);
const Park = require(`${__models}/park`);
const Class = require(`${__models}/class`);
const ClassDate = require(`${__models}/classDate`);
const Activity = require(`${__models}/activity`);
const Attendance = require(`${__models}/attendance`);
const ActivityParticipant = require(`${__models}/activityParticipant`);
const GroupMurabbi = require(`${__models}/groupMurabbi`);
const User = require(`${__models}/users`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { getAccessibleParkIds, getAccessibleGroupIds, scopeGroupFilter, resolveParkOfClass } = require(`${__utils}/scope`);
const { resolveDateRange, getStatusSummary, countByStatus } = require(`${__utils}/reportStats`);
const { toCsv, streamXlsx, EXPORT_ROW_CAP } = require(`${__utils}/export`);
const { ATTENDANCE_STATUS_VALUES } = require(`${__utils}/attendance`);
const { ACTIVITY_TYPE_VALUES, PARTICIPANT_STATUS_VALUES } = require(`${__utils}/activity`);

const ALLOWED_ATFAL_SORT_FIELDS = ["name", "dateOfBirth", "createdAt"];

const GROUP_POPULATE = {
    path: "group",
    select: "name isActive park",
    populate: { path: "park", select: "name city", populate: { path: "city", select: "name" } },
};

const EMPTY_PAGINATION = { page: 1, limit: 10, total: 0, totalPages: 1 };
const EMPTY_ATTENDANCE_SUMMARY = { present: 0, absent: 0, leave: 0, totalSessions: 0, percentage: 0 };
const EMPTY_ACTIVITY_SUMMARY = { counts: {}, total: 0 };

function formatDate(date) {
    if (!date) return "";
    return new Date(date).toISOString().slice(0, 10);
}

/** `Model.aggregate()` — unlike `.find()` — never casts query-string ids to
 * ObjectId, so every id destined for an aggregation `$match` stage must be
 * cast explicitly here first. An invalid id resolves to `null` (treated as
 * "matches nothing" by callers), never thrown, so a bad filter param behaves
 * like any other malformed-id case in this codebase (empty result, not 500). */
function toObjectId(value) {
    return typeof value === "string" && mongoose.Types.ObjectId.isValid(value)
        ? new mongoose.Types.ObjectId(value)
        : null;
}

/** Cascades group > park > city (child wins once set) into a Group id array,
 * or null for "no restriction requested" — reused by all 3 reports, mirroring
 * the frontend's own City->Park->Group cascade UX. */
async function resolveCandidateGroupIds({ city, park, group }) {
    if (group && typeof group === "string") {
        const oid = toObjectId(group);
        return oid ? [oid] : [];
    }
    if (park && typeof park === "string") return Group.find({ park }).distinct("_id");
    if (city && typeof city === "string") {
        const parkIds = await Park.find({ city }).distinct("_id");
        return Group.find({ park: { $in: parkIds } }).distinct("_id");
    }
    return null;
}

function intersectIds(a, b) {
    const bSet = new Set(b.map((id) => id.toString()));
    return a.filter((id) => bSet.has(id.toString()));
}

// ============================= Atfal Report =============================

async function buildAtfalReportFilter(req) {
    const { search, status, murabbi } = req.query;
    const filter = { isDeleted: { $ne: true } };
    if (search && typeof search === "string" && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), "i");
        filter.$or = [{ name: regex }, { fatherName: regex }];
    }
    if (status === "active") filter.isActive = true;
    else if (status === "inactive") filter.isActive = false;

    let candidateGroupIds = await resolveCandidateGroupIds(req.query);
    if (murabbi && typeof murabbi === "string") {
        const murabbiGroupIds = await GroupMurabbi.find({ murabbi, isActive: true }).distinct("group");
        candidateGroupIds = candidateGroupIds === null ? murabbiGroupIds : intersectIds(candidateGroupIds, murabbiGroupIds);
    }

    // Hard RBAC backstop — a caller-supplied city/park/group/murabbi filter
    // can only narrow the caller's actual scope, never widen it.
    const accessibleGroupIds = await getAccessibleGroupIds(req.scope);
    const groupFilter = scopeGroupFilter(candidateGroupIds, accessibleGroupIds);
    if (groupFilter !== null) filter.group = groupFilter;
    return filter;
}

exports.listAtfalReport = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { sortBy, sortOrder } = req.query;
        const filter = await buildAtfalReportFilter(req);
        const sortField = ALLOWED_ATFAL_SORT_FIELDS.includes(sortBy) ? sortBy : "name";
        const sortDirection = sortOrder === "desc" ? -1 : 1;

        const [rows, total] = await Promise.all([
            Student.find(filter)
                .populate(GROUP_POPULATE)
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Student.countDocuments(filter),
        ]);

        return responseHandler.success(
            res,
            { rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } },
            "Atfal report fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.success(res, { rows: [], pagination: EMPTY_PAGINATION }, "Atfal report fetched successfully.");
        }
        return responseHandler.error(res, error);
    }
};

const ATFAL_EXPORT_COLUMNS = [
    { key: "name", label: "Name" },
    { key: "fatherName", label: "Father's Name" },
    { key: "gender", label: "Gender" },
    { key: "dateOfBirth", label: "Date of Birth" },
    { key: "contactNumber", label: "Contact Number" },
    { key: "address", label: "Address" },
    { key: "group", label: "Group" },
    { key: "park", label: "Park" },
    { key: "city", label: "City" },
    { key: "status", label: "Status" },
];

exports.exportAtfalReport = async (req, res) => {
    try {
        const format = req.query.format === "xlsx" ? "xlsx" : "csv";
        const filter = await buildAtfalReportFilter(req);
        const students = await Student.find(filter).populate(GROUP_POPULATE).sort({ name: 1 }).limit(EXPORT_ROW_CAP).lean();

        const rows = students.map((s) => ({
            name: s.name,
            fatherName: s.fatherName,
            gender: s.gender,
            dateOfBirth: formatDate(s.dateOfBirth),
            contactNumber: s.contactNumber,
            address: s.address,
            group: s.group?.name ?? "",
            park: s.group?.park?.name ?? "",
            city: s.group?.park?.city?.name ?? "",
            status: s.isActive ? "Active" : "Inactive",
        }));

        const filename = `atfal-report-${formatDate(new Date())}`;
        if (format === "xlsx") {
            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
            return await streamXlsx(res, { sheetName: "Atfal Report", columns: ATFAL_EXPORT_COLUMNS, rows });
        }
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
        return res.status(200).send(toCsv(rows, ATFAL_EXPORT_COLUMNS));
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Nothing to export.");
        }
        return responseHandler.error(res, error);
    }
};

exports.getMurabbiOptions = async (req, res) => {
    try {
        const candidateGroupIds = await resolveCandidateGroupIds(req.query);
        const accessibleGroupIds = await getAccessibleGroupIds(req.scope);
        const groupFilter = scopeGroupFilter(candidateGroupIds, accessibleGroupIds);
        const groupMatch = groupFilter !== null ? { group: groupFilter } : {};
        const murabbiIds = await GroupMurabbi.find({ ...groupMatch, isActive: true }).distinct("murabbi");
        const murabbis = await User.find({ _id: { $in: murabbiIds } }).select("name").sort("name").lean();
        return responseHandler.success(res, { murabbis }, "Murabbi options fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.success(res, { murabbis: [] }, "Murabbi options fetched successfully.");
        }
        return responseHandler.error(res, error);
    }
};

// =========================== Attendance Report ===========================

async function buildAttendanceReportFilter(req) {
    const { attendanceStatus, search } = req.query;
    const classId = req.query.class;
    const filter = {};

    const range = resolveDateRange(req.query);
    if (range) {
        const classDateIds = await ClassDate.find({ date: range }).distinct("_id");
        filter.classDate = { $in: classDateIds };
    }
    if (ATTENDANCE_STATUS_VALUES.includes(attendanceStatus)) {
        filter.status = attendanceStatus;
    }

    // Hard RBAC backstop, on Attendance's own `group` snapshot field — never
    // gated by class/park alone (a Murabbi/Muawin's real scope is specific
    // Groups; gating by Class->Park would over-grant sibling groups in the
    // same Park).
    const candidateGroupIds = await resolveCandidateGroupIds(req.query);
    const accessibleGroupIds = await getAccessibleGroupIds(req.scope);
    const groupFilter = scopeGroupFilter(candidateGroupIds, accessibleGroupIds);
    if (groupFilter !== null) filter.group = groupFilter;

    // `class` narrows further on top of the group backstop above, never a
    // substitute for it.
    if (classId && typeof classId === "string") {
        const classOid = toObjectId(classId);
        if (!classOid) {
            filter.class = { $in: [] };
        } else {
            const accessibleParkIds = await getAccessibleParkIds(req.scope);
            const classPark = await resolveParkOfClass(classId);
            const allowed =
                accessibleParkIds === null ||
                (classPark && accessibleParkIds.some((id) => id.toString() === classPark.toString()));
            filter.class = allowed ? classOid : { $in: [] };
        }
    }

    if (search && typeof search === "string" && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), "i");
        const studentIds = await Student.find({ $or: [{ name: regex }, { fatherName: regex }] }).distinct("_id");
        filter.student = { $in: studentIds };
    }

    return filter;
}

async function runAttendanceAggregation(filter, page) {
    const pipeline = [
        { $match: filter },
        { $lookup: { from: "classdates", localField: "classDate", foreignField: "_id", as: "cd" } },
        { $unwind: "$cd" },
        { $lookup: { from: "students", localField: "student", foreignField: "_id", as: "st" } },
        { $unwind: "$st" },
        { $lookup: { from: "classes", localField: "class", foreignField: "_id", as: "cls" } },
        { $unwind: "$cls" },
        { $lookup: { from: "groups", localField: "group", foreignField: "_id", as: "grp" } },
        { $unwind: "$grp" },
        { $lookup: { from: "parks", localField: "cls.park", foreignField: "_id", as: "prk" } },
        { $unwind: "$prk" },
        { $lookup: { from: "cities", localField: "prk.city", foreignField: "_id", as: "cty" } },
        { $unwind: "$cty" },
        { $sort: { "cd.date": -1, _id: 1 } },
    ];
    const project = {
        $project: {
            _id: 1,
            date: "$cd.date",
            studentName: "$st.name",
            studentFatherName: "$st.fatherName",
            group: "$grp.name",
            park: "$prk.name",
            city: "$cty.name",
            class: "$cls.name",
            status: 1,
            remarks: 1,
        },
    };

    if (page) {
        pipeline.push({
            $facet: {
                rows: [{ $skip: (page.page - 1) * page.limit }, { $limit: page.limit }, project],
                totalCount: [{ $count: "count" }],
            },
        });
        const [result] = await Attendance.aggregate(pipeline);
        return { rows: result?.rows ?? [], total: result?.totalCount?.[0]?.count ?? 0 };
    }

    pipeline.push({ $limit: EXPORT_ROW_CAP }, project);
    const rows = await Attendance.aggregate(pipeline);
    return { rows, total: rows.length };
}

exports.listAttendanceReport = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const filter = await buildAttendanceReportFilter(req);

        const [{ rows, total }, summary] = await Promise.all([
            runAttendanceAggregation(filter, { page, limit }),
            getStatusSummary(filter),
        ]);

        return responseHandler.success(
            res,
            { rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) }, summary },
            "Attendance report fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.success(
                res,
                { rows: [], pagination: EMPTY_PAGINATION, summary: EMPTY_ATTENDANCE_SUMMARY },
                "Attendance report fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

const ATTENDANCE_EXPORT_COLUMNS = [
    { key: "date", label: "Date" },
    { key: "city", label: "City" },
    { key: "park", label: "Park" },
    { key: "group", label: "Group" },
    { key: "class", label: "Class" },
    { key: "studentName", label: "Student Name" },
    { key: "studentFatherName", label: "Father's Name" },
    { key: "status", label: "Status" },
    { key: "remarks", label: "Remarks" },
];

exports.exportAttendanceReport = async (req, res) => {
    try {
        const format = req.query.format === "xlsx" ? "xlsx" : "csv";
        const filter = await buildAttendanceReportFilter(req);
        const { rows: rawRows } = await runAttendanceAggregation(filter);
        const rows = rawRows.map((r) => ({ ...r, date: formatDate(r.date) }));

        const filename = `attendance-report-${formatDate(new Date())}`;
        if (format === "xlsx") {
            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
            return await streamXlsx(res, { sheetName: "Attendance Report", columns: ATTENDANCE_EXPORT_COLUMNS, rows });
        }
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
        return res.status(200).send(toCsv(rows, ATTENDANCE_EXPORT_COLUMNS));
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Nothing to export.");
        }
        return responseHandler.error(res, error);
    }
};

// =========================== Activities Report ===========================

async function buildActivitiesReportFilter(req) {
    const { participantStatus, activityType, search } = req.query;
    const filter = {};
    if (PARTICIPANT_STATUS_VALUES.includes(participantStatus)) {
        filter.status = participantStatus;
    }

    // Hard RBAC backstop, on ActivityParticipant's own `group` snapshot field
    // — same rule as the Attendance report above.
    const candidateGroupIds = await resolveCandidateGroupIds(req.query);
    const accessibleGroupIds = await getAccessibleGroupIds(req.scope);
    const groupFilter = scopeGroupFilter(candidateGroupIds, accessibleGroupIds);
    if (groupFilter !== null) filter.group = groupFilter;

    // Resolve date-range/activityType/soft-delete into a concrete Activity id
    // set up front, so the same flat `filter` object can power both the row
    // aggregation and a plain countByStatus() for the summary cards.
    const range = resolveDateRange(req.query);
    const activityFilter = { isDeleted: { $ne: true } };
    if (range) activityFilter.date = range;
    if (ACTIVITY_TYPE_VALUES.includes(activityType)) activityFilter.activityType = activityType;
    const activityIds = await Activity.find(activityFilter).distinct("_id");
    filter.activity = { $in: activityIds };

    if (search && typeof search === "string" && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), "i");
        const [matchedActivityIds, matchedStudentIds] = await Promise.all([
            Activity.find({ name: regex }).distinct("_id"),
            Student.find({ $or: [{ name: regex }, { fatherName: regex }] }).distinct("_id"),
        ]);
        filter.$or = [{ student: { $in: matchedStudentIds } }, { activity: { $in: matchedActivityIds } }];
    }

    return filter;
}

async function runActivitiesAggregation(filter, page) {
    const pipeline = [
        { $match: filter },
        { $lookup: { from: "activities", localField: "activity", foreignField: "_id", as: "act" } },
        { $unwind: "$act" },
        { $lookup: { from: "students", localField: "student", foreignField: "_id", as: "st" } },
        { $unwind: "$st" },
        { $lookup: { from: "groups", localField: "group", foreignField: "_id", as: "grp" } },
        { $unwind: "$grp" },
        { $lookup: { from: "parks", localField: "act.park", foreignField: "_id", as: "prk" } },
        { $unwind: "$prk" },
        { $lookup: { from: "cities", localField: "prk.city", foreignField: "_id", as: "cty" } },
        { $unwind: "$cty" },
        { $sort: { "act.date": -1, _id: 1 } },
    ];
    const project = {
        $project: {
            _id: 1,
            date: "$act.date",
            activityName: "$act.name",
            activityType: "$act.activityType",
            park: "$prk.name",
            city: "$cty.name",
            group: "$grp.name",
            studentName: "$st.name",
            studentFatherName: "$st.fatherName",
            status: 1,
        },
    };

    if (page) {
        pipeline.push({
            $facet: {
                rows: [{ $skip: (page.page - 1) * page.limit }, { $limit: page.limit }, project],
                totalCount: [{ $count: "count" }],
            },
        });
        const [result] = await ActivityParticipant.aggregate(pipeline);
        return { rows: result?.rows ?? [], total: result?.totalCount?.[0]?.count ?? 0 };
    }

    pipeline.push({ $limit: EXPORT_ROW_CAP }, project);
    const rows = await ActivityParticipant.aggregate(pipeline);
    return { rows, total: rows.length };
}

exports.listActivitiesReport = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const filter = await buildActivitiesReportFilter(req);

        const [{ rows, total }, summary] = await Promise.all([
            runActivitiesAggregation(filter, { page, limit }),
            countByStatus(ActivityParticipant, filter),
        ]);

        return responseHandler.success(
            res,
            { rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) }, summary },
            "Activities report fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.success(
                res,
                { rows: [], pagination: EMPTY_PAGINATION, summary: EMPTY_ACTIVITY_SUMMARY },
                "Activities report fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

const ACTIVITIES_EXPORT_COLUMNS = [
    { key: "date", label: "Date" },
    { key: "activityName", label: "Activity" },
    { key: "activityType", label: "Type" },
    { key: "city", label: "City" },
    { key: "park", label: "Park" },
    { key: "group", label: "Group" },
    { key: "studentName", label: "Student Name" },
    { key: "studentFatherName", label: "Father's Name" },
    { key: "status", label: "Status" },
];

exports.exportActivitiesReport = async (req, res) => {
    try {
        const format = req.query.format === "xlsx" ? "xlsx" : "csv";
        const filter = await buildActivitiesReportFilter(req);
        const { rows: rawRows } = await runActivitiesAggregation(filter);
        const rows = rawRows.map((r) => ({ ...r, date: formatDate(r.date) }));

        const filename = `activities-report-${formatDate(new Date())}`;
        if (format === "xlsx") {
            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
            return await streamXlsx(res, { sheetName: "Activities Report", columns: ACTIVITIES_EXPORT_COLUMNS, rows });
        }
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
        return res.status(200).send(toCsv(rows, ACTIVITIES_EXPORT_COLUMNS));
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Nothing to export.");
        }
        return responseHandler.error(res, error);
    }
};
