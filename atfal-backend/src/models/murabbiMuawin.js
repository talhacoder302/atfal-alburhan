const mongoose = require("mongoose");

// Same "assignment event" pattern as GroupMurabbi. `group` is denormalized
// here (rather than derived transitively through `murabbi`) so a Muawin's
// history stays tied to the group they actually supported, even if that
// Murabbi later moves to a different group.
const murabbiMuawinSchema = new mongoose.Schema({
    murabbi: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    muawin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    group: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Group",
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

// Fast lookup of a Murabbi's current team within a group.
murabbiMuawinSchema.index({ murabbi: 1, group: 1, isActive: 1 });
// Fast lookup of a Muawin's current (single) active assignment, for reassignment.
murabbiMuawinSchema.index({ muawin: 1, isActive: 1 });

module.exports = mongoose.model("MurabbiMuawin", murabbiMuawinSchema);
