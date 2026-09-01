const mongoose = require("mongoose");

const studentGroupHistorySchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    park: { type: mongoose.Schema.Types.ObjectId, ref: "Park", required: true },
    fromDate: { type: Date, required: true },
    // null = this is the student's current stint.
    toDate: { type: Date, default: null },
}, { timestamps: true });

studentGroupHistorySchema.index({ student: 1, fromDate: -1 });

module.exports = mongoose.model("StudentGroupHistory", studentGroupHistorySchema);
