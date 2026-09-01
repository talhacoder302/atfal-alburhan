const mongoose = require("mongoose");
const { ACTIVITY_TYPE_VALUES } = require(`${__utils}/activity`);

const activitySchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    activityType: { type: String, required: true, enum: ACTIVITY_TYPE_VALUES },
    date: { type: Date, required: true },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    park: { type: mongoose.Schema.Types.ObjectId, ref: "Park", required: true },
    location: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
}, { timestamps: true });

activitySchema.index({ park: 1, date: 1 });

module.exports = mongoose.model("Activity", activitySchema);
