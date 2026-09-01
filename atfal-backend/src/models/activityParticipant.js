const mongoose = require("mongoose");
const { PARTICIPANT_STATUS_VALUES } = require(`${__utils}/activity`);

const activityParticipantSchema = new mongoose.Schema({
    activity: { type: mongoose.Schema.Types.ObjectId, ref: "Activity", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    // Snapshot of the student's Group at the time they were added, so a later
    // Group move never rewrites this activity's historical roster.
    group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    status: { type: String, required: true, enum: PARTICIPANT_STATUS_VALUES, default: "REGISTERED" },
}, { timestamps: true });

// One participant row per student per activity — the hard backstop against
// duplicates, on top of the application-level checks.
activityParticipantSchema.index({ activity: 1, student: 1 }, { unique: true });
activityParticipantSchema.index({ activity: 1 });

module.exports = mongoose.model("ActivityParticipant", activityParticipantSchema);
