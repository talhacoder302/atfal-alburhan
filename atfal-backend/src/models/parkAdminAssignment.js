const mongoose = require("mongoose");

// A simple join table — a PARK_ADMIN can be assigned to many Parks, and a
// Park can have many admins. Unlike GroupMurabbi/MurabbiMuawin this needs no
// "assignment event" history (nothing in this phase reads Park Admin history);
// removing an assignment just deletes the row.
const parkAdminAssignmentSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    park: { type: mongoose.Schema.Types.ObjectId, ref: "Park", required: true },
    assignedAt: { type: Date, default: Date.now },
}, { timestamps: true });

parkAdminAssignmentSchema.index({ user: 1, park: 1 }, { unique: true });
parkAdminAssignmentSchema.index({ user: 1 });

module.exports = mongoose.model("ParkAdminAssignment", parkAdminAssignmentSchema);
