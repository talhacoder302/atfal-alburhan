const mongoose = require("mongoose");

// Mirrors ParkAdminAssignment one level up: a MASOOL can be responsible for
// many Cities, and a City can have many Masools. Removing an assignment just
// deletes the row — nothing reads assignment history.
const cityMasoolAssignmentSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    city: { type: mongoose.Schema.Types.ObjectId, ref: "City", required: true },
    assignedAt: { type: Date, default: Date.now },
}, { timestamps: true });

cityMasoolAssignmentSchema.index({ user: 1, city: 1 }, { unique: true });
cityMasoolAssignmentSchema.index({ user: 1 });

module.exports = mongoose.model("CityMasoolAssignment", cityMasoolAssignmentSchema);
