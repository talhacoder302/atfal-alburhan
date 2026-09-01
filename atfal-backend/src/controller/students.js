const Student = require(`${__models}/student`);
const Group = require(`${__models}/group`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { GENDER_VALUES } = require(`${__utils}/gender`);
const { recordMoveHistory } = require(`${__controller}/studentProfile`);
const { getAccessibleGroupIds } = require(`${__utils}/scope`);

const MIN_NAME_LENGTH = 2;
const MIN_CONTACT_LENGTH = 7;
const MAX_ADDRESS_LENGTH = 500;
const ALLOWED_SORT_FIELDS = ["name", "dateOfBirth", "createdAt", "updatedAt"];

const GROUP_POPULATE = {
    path: "group",
    select: "name isActive park",
    populate: { path: "park", select: "name city", populate: { path: "city", select: "name" } },
};

function findByNameCaseInsensitive(name) {
    return new RegExp(`^${escapeRegex(name)}$`, "i");
}

function parseDateOfBirth(value) {
    if (!value || (typeof value !== "string" && !(value instanceof Date))) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    if (date.getTime() > Date.now()) return null;
    return date;
}

exports.createStudent = async (req, res) => {
    try {
        const { name, fatherName, dateOfBirth, gender, contactNumber, address, group, isActive } = req.body || {};

        const trimmedName = typeof name === "string" ? name.trim() : "";
        const trimmedFatherName = typeof fatherName === "string" ? fatherName.trim() : "";
        const trimmedContact = typeof contactNumber === "string" ? contactNumber.trim() : "";
        const trimmedAddress = typeof address === "string" ? address.trim() : "";
        const parsedDob = parseDateOfBirth(dateOfBirth);

        const errors = [];
        if (trimmedName.length < MIN_NAME_LENGTH) {
            errors.push(`Student name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (trimmedFatherName.length < MIN_NAME_LENGTH) {
            errors.push(`Father's name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (!dateOfBirth) {
            errors.push("Date of birth is required.");
        } else if (!parsedDob) {
            errors.push("Date of birth must be a valid date that is not in the future.");
        }
        if (!gender || !GENDER_VALUES.includes(gender)) {
            errors.push("Gender must be either MALE or FEMALE.");
        }
        if (trimmedContact.length < MIN_CONTACT_LENGTH) {
            errors.push(`Contact number must be at least ${MIN_CONTACT_LENGTH} characters.`);
        }
        if (trimmedAddress.length > MAX_ADDRESS_LENGTH) {
            errors.push(`Address must be at most ${MAX_ADDRESS_LENGTH} characters.`);
        }
        if (!group || typeof group !== "string") {
            errors.push("Group is required.");
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const groupDoc = await Group.findById(group);
        if (!groupDoc) {
            return responseHandler.validationError(res, ["Selected group was not found."], "Validation failed.");
        }
        if (!groupDoc.isActive) {
            return responseHandler.validationError(
                res,
                ["Cannot add a student to an inactive group."],
                "Validation failed."
            );
        }

        const duplicate = await Student.findOne({
            group: groupDoc._id,
            isDeleted: { $ne: true },
            name: findByNameCaseInsensitive(trimmedName),
            fatherName: findByNameCaseInsensitive(trimmedFatherName),
            dateOfBirth: parsedDob,
        });
        if (duplicate) {
            return responseHandler.validationError(
                res,
                ["A student with this name, father's name, and date of birth already exists in this group."],
                "Validation failed."
            );
        }

        const student = await Student.create({
            name: trimmedName,
            fatherName: trimmedFatherName,
            dateOfBirth: parsedDob,
            gender,
            contactNumber: trimmedContact,
            address: trimmedAddress,
            group: groupDoc._id,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });
        await student.populate(GROUP_POPULATE);

        return responseHandler.success(res, { student: student.toObject() }, "Student created successfully.", 201);
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.validationError(res, ["Selected group was not found."], "Validation failed.");
        }
        return responseHandler.error(res, error);
    }
};

exports.listStudents = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, status, group, park, gender, sortBy, sortOrder } = req.query;

        const filter = { isDeleted: { $ne: true } };
        if (search && typeof search === "string" && search.trim()) {
            const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
            filter.$or = [{ name: searchRegex }, { fatherName: searchRegex }];
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;
        // Never let a caller-supplied group/park filter override the caller's
        // actual scope — intersect the two rather than trusting the query param.
        const accessibleGroupIds = await getAccessibleGroupIds(req.scope);
        if (group && typeof group === "string") {
            const withinScope = accessibleGroupIds === null || accessibleGroupIds.some((id) => id.toString() === group);
            filter.group = withinScope ? group : { $in: [] };
        } else if (park && typeof park === "string") {
            const parkGroupIds = await Group.find({ park }).distinct("_id");
            const groupIds =
                accessibleGroupIds === null
                    ? parkGroupIds
                    : parkGroupIds.filter((id) =>
                          accessibleGroupIds.some((allowed) => allowed.toString() === id.toString())
                      );
            filter.group = { $in: groupIds };
        } else if (accessibleGroupIds !== null) {
            filter.group = { $in: accessibleGroupIds };
        }
        if (gender && GENDER_VALUES.includes(gender)) {
            filter.gender = gender;
        }

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "name";
        const sortDirection = sortOrder === "desc" ? -1 : 1;

        const [students, total] = await Promise.all([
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
            {
                students,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Students fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            // Malformed group filter id — no students can match it.
            return responseHandler.success(
                res,
                { students: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
                "Students fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.getStudent = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.params.id, isDeleted: { $ne: true } }).populate(
            GROUP_POPULATE
        );
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.success(res, { student: student.toObject() }, "Student fetched successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateStudent = async (req, res) => {
    try {
        const { name, fatherName, dateOfBirth, gender, contactNumber, address } = req.body || {};

        const errors = [];
        if (name !== undefined && (typeof name !== "string" || name.trim().length < MIN_NAME_LENGTH)) {
            errors.push(`Student name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (
            fatherName !== undefined &&
            (typeof fatherName !== "string" || fatherName.trim().length < MIN_NAME_LENGTH)
        ) {
            errors.push(`Father's name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        let parsedDob;
        if (dateOfBirth !== undefined) {
            parsedDob = parseDateOfBirth(dateOfBirth);
            if (!parsedDob) {
                errors.push("Date of birth must be a valid date that is not in the future.");
            }
        }
        if (gender !== undefined && !GENDER_VALUES.includes(gender)) {
            errors.push("Gender must be either MALE or FEMALE.");
        }
        if (
            contactNumber !== undefined &&
            (typeof contactNumber !== "string" || contactNumber.trim().length < MIN_CONTACT_LENGTH)
        ) {
            errors.push(`Contact number must be at least ${MIN_CONTACT_LENGTH} characters.`);
        }
        if (
            address !== undefined &&
            typeof address === "string" &&
            address.trim().length > MAX_ADDRESS_LENGTH
        ) {
            errors.push(`Address must be at most ${MAX_ADDRESS_LENGTH} characters.`);
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const student = await Student.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        if (name !== undefined) {
            const trimmedName = name.trim();
            const trimmedFatherName =
                fatherName !== undefined ? fatherName.trim() : student.fatherName;
            const effectiveDob = parsedDob !== undefined ? parsedDob : student.dateOfBirth;
            const isUnchanged =
                trimmedName.toLowerCase() === student.name.toLowerCase() &&
                trimmedFatherName.toLowerCase() === student.fatherName.toLowerCase() &&
                effectiveDob.getTime() === student.dateOfBirth.getTime();
            if (!isUnchanged) {
                const duplicate = await Student.findOne({
                    _id: { $ne: student._id },
                    group: student.group,
                    isDeleted: { $ne: true },
                    name: findByNameCaseInsensitive(trimmedName),
                    fatherName: findByNameCaseInsensitive(trimmedFatherName),
                    dateOfBirth: effectiveDob,
                });
                if (duplicate) {
                    return responseHandler.validationError(
                        res,
                        ["A student with this name, father's name, and date of birth already exists in this group."],
                        "Validation failed."
                    );
                }
            }
            student.name = trimmedName;
        }
        if (fatherName !== undefined) student.fatherName = fatherName.trim();
        if (parsedDob !== undefined) student.dateOfBirth = parsedDob;
        if (gender !== undefined) student.gender = gender;
        if (contactNumber !== undefined) student.contactNumber = contactNumber.trim();
        if (address !== undefined) student.address = typeof address === "string" ? address.trim() : "";

        await student.save();
        await student.populate(GROUP_POPULATE);

        return responseHandler.success(res, { student: student.toObject() }, "Student updated successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.setStudentStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        const student = await Student.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        student.isActive = isActive;
        await student.save();
        await student.populate(GROUP_POPULATE);

        return responseHandler.success(
            res,
            { student: student.toObject() },
            `Student ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.moveStudent = async (req, res) => {
    try {
        const { group } = req.body || {};
        if (!group || typeof group !== "string") {
            return responseHandler.validationError(res, ["Target group is required."], "Validation failed.");
        }

        const student = await Student.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        const groupDoc = await Group.findById(group);
        if (!groupDoc) {
            return responseHandler.validationError(res, ["Selected group was not found."], "Validation failed.");
        }
        if (!groupDoc.isActive) {
            return responseHandler.validationError(
                res,
                ["Cannot move a student to an inactive group."],
                "Validation failed."
            );
        }
        if (groupDoc._id.toString() === student.group.toString()) {
            return responseHandler.validationError(
                res,
                ["Student is already in this group."],
                "Validation failed."
            );
        }

        const duplicate = await Student.findOne({
            _id: { $ne: student._id },
            group: groupDoc._id,
            isDeleted: { $ne: true },
            name: findByNameCaseInsensitive(student.name),
            fatherName: findByNameCaseInsensitive(student.fatherName),
            dateOfBirth: student.dateOfBirth,
        });
        if (duplicate) {
            return responseHandler.validationError(
                res,
                ["A student with this name, father's name, and date of birth already exists in the target group."],
                "Validation failed."
            );
        }

        const previousGroupId = student.group;
        student.group = groupDoc._id;
        await student.save();
        await student.populate(GROUP_POPULATE);

        const previousGroupDoc = await Group.findById(previousGroupId).select("park");
        await recordMoveHistory(student, previousGroupDoc, groupDoc);

        return responseHandler.success(res, { student: student.toObject() }, "Student moved successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deleteStudent = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
        if (!student) {
            return responseHandler.notFound(res, "Student not found.");
        }

        student.isDeleted = true;
        student.deletedAt = new Date();
        student.isActive = false;
        await student.save();

        return responseHandler.success(res, {}, "Student deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Student not found.");
        }
        return responseHandler.error(res, error);
    }
};
