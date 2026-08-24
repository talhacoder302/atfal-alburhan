const mongoose = require("mongoose");

const classDateSchema = new mongoose.Schema({
    class: { type: mongoose.Schema.Types.ObjectId, ref: "Class", required: true },
    date: { type: Date, required: true },
}, { timestamps: true });

// A Class can't have the same calendar date scheduled twice.
classDateSchema.index({ class: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("ClassDate", classDateSchema);
