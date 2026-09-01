const Attendance = require(`${__models}/attendance`);
const Class = require(`${__models}/class`);
const ClassDate = require(`${__models}/classDate`);
const Group = require(`${__models}/group`);
const Student = require(`${__models}/student`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { ATTENDANCE_STATUS_VALUES } = require(`${__utils}/attendance`);

const MAX_REMARKS_LENGTH = 300;

const CLASS_POPULATE = {
    path: "class",
    select: "name park isActive isDeleted",
    populate: { path: "park", select: "name city isActive", populate: { path: "city", select: "name" } },
};

/**
 * Every active, non-deleted Atfal belonging to an active Group in the given
 * Park — recomputed live on every call, so a Group move or deactivation is
 * always reflected immediately without any manual Class<->Atfal assignment.
 */
async function getEligibleStudents(parkId) {
    const groupIds = await Group.find({ park: parkId, isActive: true }).distinct("_id");
    if (groupIds.length === 0) return [];
    return Student.find({
        group: { $in: groupIds },
        isActive: true,
        isDeleted: { $ne: true },
    })
        .populate({ path: "group", select: "name isActive" })
        .sort({ name: 1 })
        .lean();
}

function buildSummary(totalEligible, records) {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const record of records) {
        if (record.status === "PRESENT") present += 1;
        else if (record.status === "ABSENT") absent += 1;
        else if (record.status === "LEAVE") leave += 1;
    }
    const marked = present + absent + leave;
    const percentage = totalEligible > 0 ? Math.round((present / totalEligible) * 1000) / 10 : 0;
    return {
        totalEligible,
        present,
        absent,
        leave,
        marked,
        unmarked: Math.max(totalEligible - marked, 0),
        percentage,
    };
}

async function loadClassDateWithClass(classDateId) {
    return ClassDate.findById(classDateId).populate(CLASS_POPULATE);
}

function isValidSession(classDate) {
    return !!(classDate && classDate.class && !classDate.class.isDeleted);
}

exports.getEligibleStudents = getEligibleStudents;

exports.getClassSessions = async (req, res) => {
    try {
        const { classId } = req.params;
        const classDoc = await Class.findOne({ _id: classId, isDeleted: { $ne: true } });
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }

        const classDates = await ClassDate.find({ class: classDoc._id }).sort({ date: -1 }).lean();
        const eligibleStudents = await getEligibleStudents(classDoc.park);
        const totalEligible = eligibleStudents.length;

        const dateIds = classDates.map((d) => d._id);
        const records = dateIds.length ? await Attendance.find({ classDate: { $in: dateIds } }).lean() : [];
        const recordsByDate = new Map();
        for (const record of records) {
            const key = record.classDate.toString();
            if (!recordsByDate.has(key)) recordsByDate.set(key, []);
            recordsByDate.get(key).push(record);
        }

        const sessions = classDates.map((classDate) => {
            const dateRecords = recordsByDate.get(classDate._id.toString()) ?? [];
            return {
                classDate: { _id: classDate._id, date: classDate.date },
                summary: buildSummary(totalEligible, dateRecords),
                isTaken: dateRecords.length > 0,
            };
        });

        return responseHandler.success(res, { sessions }, "Attendance sessions fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.getSession = async (req, res) => {
    try {
        const { classDateId } = req.params;
        const classDate = await loadClassDateWithClass(classDateId);
        if (!isValidSession(classDate)) {
            return responseHandler.notFound(res, "Class session not found.");
        }

        const classDoc = classDate.class;
        const eligibleStudents = await getEligibleStudents(classDoc.park._id);
        const existingRecords = await Attendance.find({ classDate: classDate._id }).lean();
        const recordByStudent = new Map(existingRecords.map((r) => [r.student.toString(), r]));

        const students = eligibleStudents.map((student) => {
            const record = recordByStudent.get(student._id.toString());
            return {
                student: {
                    _id: student._id,
                    name: student.name,
                    fatherName: student.fatherName,
                    group: student.group,
                },
                status: record ? record.status : null,
                remarks: record ? record.remarks : "",
            };
        });

        const summary = buildSummary(eligibleStudents.length, existingRecords);

        return responseHandler.success(
            res,
            {
                classDate: { _id: classDate._id, date: classDate.date },
                class: classDoc,
                students,
                summary,
            },
            "Attendance session fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class session not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.saveAttendance = async (req, res) => {
    try {
        const { classDateId } = req.params;
        const { records } = req.body || {};

        if (!Array.isArray(records) || records.length === 0) {
            return responseHandler.validationError(
                res,
                ["At least one attendance record is required."],
                "Validation failed."
            );
        }

        const classDate = await loadClassDateWithClass(classDateId);
        if (!isValidSession(classDate)) {
            return responseHandler.notFound(res, "Class session not found.");
        }
        const classDoc = classDate.class;
        if (!classDoc.isActive) {
            return responseHandler.validationError(
                res,
                ["Cannot record attendance for an inactive class."],
                "Validation failed."
            );
        }

        const eligibleStudents = await getEligibleStudents(classDoc.park._id);
        const eligibleMap = new Map(eligibleStudents.map((s) => [s._id.toString(), s]));

        const errors = [];
        const seen = new Set();
        const validRecords = [];
        for (const record of records || []) {
            const { student, status, remarks } = record || {};
            if (typeof student !== "string" || !eligibleMap.has(student)) {
                errors.push("One or more students are not eligible for this class session.");
                continue;
            }
            if (seen.has(student)) {
                errors.push("Duplicate entry for the same student in this request.");
                continue;
            }
            seen.add(student);
            if (!ATTENDANCE_STATUS_VALUES.includes(status)) {
                errors.push(`Invalid attendance status for ${eligibleMap.get(student).name}.`);
                continue;
            }
            const trimmedRemarks = typeof remarks === "string" ? remarks.trim() : "";
            if (trimmedRemarks.length > MAX_REMARKS_LENGTH) {
                errors.push(
                    `Remarks for ${eligibleMap.get(student).name} must be at most ${MAX_REMARKS_LENGTH} characters.`
                );
                continue;
            }
            validRecords.push({
                student,
                status,
                remarks: trimmedRemarks,
                group: eligibleMap.get(student).group._id,
            });
        }

        if (errors.length) {
            // De-duplicate repeated generic messages so the toast stays readable.
            return responseHandler.validationError(res, [...new Set(errors)], "Validation failed.");
        }

        await Promise.all(
            validRecords.map((r) =>
                Attendance.findOneAndUpdate(
                    { classDate: classDate._id, student: r.student },
                    {
                        $set: {
                            class: classDoc._id,
                            classDate: classDate._id,
                            student: r.student,
                            group: r.group,
                            status: r.status,
                            remarks: r.remarks,
                        },
                    },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                )
            )
        );

        // Return the refreshed session in one round trip.
        req.params.classDateId = classDate._id.toString();
        return exports.getSession(req, res);
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class session not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(res, ["Duplicate attendance record detected."], "Validation failed.");
        }
        return responseHandler.error(res, error);
    }
};
