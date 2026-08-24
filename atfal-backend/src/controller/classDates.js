const Class = require(`${__models}/class`);
const ClassDate = require(`${__models}/classDate`);
const { responseHandler } = require(`${__utils}/responseHandler`);

function parseCalendarDate(value) {
    if (!value || typeof value !== "string") return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date;
}

/** Every scheduled date for a Class, oldest first — the shape future Attendance will iterate over. */
async function getClassDates(classId) {
    const dates = await ClassDate.find({ class: classId }).sort({ date: 1 }).lean();
    return dates;
}

exports.getClassDates = getClassDates;

exports.addClassDate = async (req, res) => {
    try {
        const { classId } = req.params;
        const { date } = req.body || {};

        const parsedDate = parseCalendarDate(date);
        if (!parsedDate) {
            return responseHandler.validationError(res, ["A valid date is required."], "Validation failed.");
        }

        const classDoc = await Class.findOne({ _id: classId, isDeleted: { $ne: true } });
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }

        const duplicate = await ClassDate.findOne({ class: classDoc._id, date: parsedDate });
        if (duplicate) {
            return responseHandler.validationError(
                res,
                ["This date is already scheduled for this class."],
                "Validation failed."
            );
        }

        await ClassDate.create({ class: classDoc._id, date: parsedDate });
        const dates = await getClassDates(classDoc._id);

        return responseHandler.success(res, { dates }, "Class date added successfully.", 201);
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["This date is already scheduled for this class."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.removeClassDate = async (req, res) => {
    try {
        const { classId, dateId } = req.params;

        const classDoc = await Class.findOne({ _id: classId, isDeleted: { $ne: true } });
        if (!classDoc) {
            return responseHandler.notFound(res, "Class not found.");
        }

        const classDate = await ClassDate.findOneAndDelete({ _id: dateId, class: classDoc._id });
        if (!classDate) {
            return responseHandler.notFound(res, "Scheduled date not found.");
        }

        const dates = await getClassDates(classDoc._id);
        return responseHandler.success(res, { dates }, "Class date removed successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Class not found.");
        }
        return responseHandler.error(res, error);
    }
};
