const { GENDER_VALUES } = require(`${__utils}/gender`);

const MIN_NAME_LENGTH = 2;
const MIN_CONTACT_LENGTH = 7;
const MAX_ADDRESS_LENGTH = 500;

function parseDateOfBirth(value) {
    if (!value || (typeof value !== "string" && !(value instanceof Date))) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    if (date.getTime() > Date.now()) return null;
    return date;
}

/**
 * Validates and normalizes the plain fields of a NEW student — everything
 * except the group, whose lookup differs between the form (an id) and an
 * import (city/park/group names). Shared by `createStudent` and the Atfal
 * import so both enforce exactly the same rules and messages.
 */
function validateNewStudentFields({ name, fatherName, dateOfBirth, gender, contactNumber, address }) {
    const trimmedName = typeof name === "string" ? name.trim() : "";
    const trimmedFatherName = typeof fatherName === "string" ? fatherName.trim() : "";
    const trimmedContact = typeof contactNumber === "string" ? contactNumber.trim() : "";
    const trimmedAddress = typeof address === "string" ? address.trim() : "";
    const parsedDob = parseDateOfBirth(dateOfBirth);

    const errors = [];
    if (trimmedName.length < MIN_NAME_LENGTH) {
        errors.push(`Student name must be at least ${MIN_NAME_LENGTH} characters.`);
    }
    if (trimmedFatherName.length < MIN_NAME_LENGTH) {
        errors.push(`Father's name must be at least ${MIN_NAME_LENGTH} characters.`);
    }
    if (!dateOfBirth) {
        errors.push("Date of birth is required.");
    } else if (!parsedDob) {
        errors.push("Date of birth must be a valid date that is not in the future.");
    }
    if (!gender || !GENDER_VALUES.includes(gender)) {
        errors.push("Gender must be either MALE or FEMALE.");
    }
    if (trimmedContact.length < MIN_CONTACT_LENGTH) {
        errors.push(`Contact number must be at least ${MIN_CONTACT_LENGTH} characters.`);
    }
    if (trimmedAddress.length > MAX_ADDRESS_LENGTH) {
        errors.push(`Address must be at most ${MAX_ADDRESS_LENGTH} characters.`);
    }

    return {
        errors,
        value: {
            name: trimmedName,
            fatherName: trimmedFatherName,
            dateOfBirth: parsedDob,
            gender,
            contactNumber: trimmedContact,
            address: trimmedAddress,
        },
    };
}

/** Identity used for "same student already in this group" checks — matches
 * the case-insensitive name/father's-name + exact date-of-birth rule. */
function studentDuplicateKey(groupId, name, fatherName, dateOfBirth) {
    return [
        groupId.toString(),
        name.trim().toLowerCase(),
        fatherName.trim().toLowerCase(),
        new Date(dateOfBirth).getTime(),
    ].join("|");
}

module.exports = {
    MIN_NAME_LENGTH,
    MIN_CONTACT_LENGTH,
    MAX_ADDRESS_LENGTH,
    parseDateOfBirth,
    validateNewStudentFields,
    studentDuplicateKey,
};
