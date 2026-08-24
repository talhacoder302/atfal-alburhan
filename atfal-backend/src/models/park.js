const mongoose = require("mongoose");

const parkSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    city: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "City",
        required: true,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, { timestamps: true });

// A park name only needs to be unique within its own city.
parkSchema.index({ city: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Park", parkSchema);
