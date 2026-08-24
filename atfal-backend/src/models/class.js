const mongoose = require("mongoose");

const classSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    park: { type: mongoose.Schema.Types.ObjectId, ref: "Park", required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
}, { timestamps: true });

classSchema.index({ park: 1, isDeleted: 1 });

module.exports = mongoose.model("Class", classSchema);
