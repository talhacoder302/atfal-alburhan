const mongoose = require("mongoose");

// Each row is an assignment *event*, never mutated in place — reassigning or
// removing a Murabbi deactivates the current row and (for reassignment) inserts
// a new one. This keeps a natural audit trail without needing a separate log.
const groupMurabbiSchema = new mongoose.Schema({
    group: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Group",
        required: true,
    },
    murabbi: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    assignedAt: {
        type: Date,
        default: Date.now,
    },
    removedAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

// Fast lookup of the current active assignment for a group.
groupMurabbiSchema.index({ group: 1, isActive: 1 });

module.exports = mongoose.model("GroupMurabbi", groupMurabbiSchema);
