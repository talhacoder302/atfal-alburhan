const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true,
        default: "",
    },
    park: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Park",
        required: true,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, { timestamps: true });

// A group name only needs to be unique within its own park.
groupSchema.index({ park: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Group", groupSchema);
