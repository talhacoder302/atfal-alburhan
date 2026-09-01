const mongoose = require("mongoose");
const { ATTENDANCE_STATUS_VALUES } = require(`${__utils}/attendance`);

const attendanceSchema = new mongoose.Schema({
    class: { type: mongoose.Schema.Types.ObjectId, ref: "Class", required: true },
    classDate: { type: mongoose.Schema.Types.ObjectId, ref: "ClassDate", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    // Snapshot of the student's Group at the time attendance was recorded, so a
    // later Group move never rewrites history for a session that already happened.
    group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    status: { type: String, required: true, enum: ATTENDANCE_STATUS_VALUES },
    remarks: { type: String, trim: true, default: "" },
}, { timestamps: true });

// One attendance record per student per class session — the hard backstop
// against duplicates, on top of the application-level upsert logic.
attendanceSchema.index({ classDate: 1, student: 1 }, { unique: true });
attendanceSchema.index({ classDate: 1 });

module.exports = mongoose.model("Attendance", attendanceSchema);
