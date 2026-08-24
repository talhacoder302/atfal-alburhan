const mongoose = require("mongoose");
const { GENDER_VALUES } = require(`${__utils}/gender`);

const studentSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    fatherName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, required: true, enum: GENDER_VALUES },
    contactNumber: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: "" },
    group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
}, { timestamps: true });

studentSchema.index({ group: 1, isDeleted: 1 });

module.exports = mongoose.model("Student", studentSchema);
