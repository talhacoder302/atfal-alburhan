const ExcelJS = require("exceljs");
const Student = require(`${__models}/student`);
const Group = require(`${__models}/group`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { getAccessibleGroupIds } = require(`${__utils}/scope`);
const { GENDER_VALUES } = require(`${__utils}/gender`);
const { toCsv, EXPORT_ROW_CAP } = require(`${__utils}/export`);
const { validateNewStudentFields, studentDuplicateKey } = require(`${__utils}/studentInput`);
const {
    MAX_IMPORT_ROWS,
    ImportFileError,
    normalizeName,
    cellText,
    formatSheetDate,
    parseSheetDate,
    readSheetRows,
    addDataSheet,
    addListValidation,
    addListsSheet,
    addInstructionsSheet,
    sendWorkbook,
} = require(`${__utils}/spreadsheet`);
const { buildStudentListFilter } = require(`${__controller}/students`);

const SHEET_NAME = "Atfal";
const PREVIEW_SAMPLE_SIZE = 5;

/**
 * One definition drives the template, the import parser and the export, so
 * an exported file can be edited and re-imported without renaming headers.
 * Groups are identified by City + Park + Group *names* (not ids) because
 * that's what people actually have in their own lists.
 */
const STUDENT_COLUMNS = [
    { key: "city", label: "City", required: true, width: 18, help: "Name of an existing city.", example: "Lahore" },
    { key: "park", label: "Park", required: true, width: 22, help: "A park inside that city.", example: "Model Town Park" },
    {
        key: "group",
        label: "Group",
        required: true,
        width: 22,
        help: "An active group inside that park. The \"Valid Groups\" sheet lists every City / Park / Group you can import into.",
        example: "Group A",
    },
    { key: "name", label: "Name", required: true, width: 24, help: "Student's full name, at least 2 characters.", example: "Ahmad Ali" },
    { key: "fatherName", label: "Father's Name", required: true, width: 24, help: "At least 2 characters.", example: "Ali Raza" },
    {
        key: "dateOfBirth",
        label: "Date of Birth",
        required: true,
        format: "date",
        width: 16,
        help: "DD/MM/YYYY (for example 15/03/2016) or an Excel date. Cannot be in the future.",
        example: "15/03/2016",
    },
    { key: "gender", label: "Gender", required: true, width: 12, help: "MALE or FEMALE.", example: "MALE" },
    {
        key: "contactNumber",
        label: "Contact Number",
        required: true,
        format: "text",
        width: 18,
        help: "At least 7 characters. The column is formatted as text so a leading 0 is kept.",
        example: "03001234567",
    },
    { key: "address", label: "Address", required: false, width: 34, help: "Optional, up to 500 characters.", example: "House 12, Street 4" },
    { key: "status", label: "Status", required: false, width: 12, help: "Active or Inactive. Leave blank for Active.", example: "Active" },
];

const GROUP_LOOKUP_POPULATE = {
    path: "park",
    select: "name city",
    populate: { path: "city", select: "name" },
};

function pathKey(...parts) {
    return parts.map(normalizeName).join("|");
}

/**
 * Every group the caller may import into (or see in the template), indexed
 * by City/Park/Group name. Groups outside the caller's scope are simply not
 * in the lookup, so a row naming one gets the same "not found" error as a
 * typo — no existence is leaked across scopes.
 */
async function loadGroupLookup(scope) {
    const accessibleGroupIds = await getAccessibleGroupIds(scope);
    const filter = accessibleGroupIds === null ? {} : { _id: { $in: accessibleGroupIds } };
    const groups = await Group.find(filter).select("name isActive park").populate(GROUP_LOOKUP_POPULATE).lean();

    const byPath = new Map();
    const cityKeys = new Set();
    const parkKeys = new Set();
    for (const group of groups) {
        const parkName = group.park?.name;
        const cityName = group.park?.city?.name;
        if (!parkName || !cityName) continue;
        cityKeys.add(pathKey(cityName));
        parkKeys.add(pathKey(cityName, parkName));
        byPath.set(pathKey(cityName, parkName, group.name), {
            _id: group._id,
            name: group.name,
            isActive: group.isActive,
            parkName,
            cityName,
        });
    }
    return { groups: [...byPath.values()], byPath, cityKeys, parkKeys };
}

function parseGender(value) {
    const text = cellText(value).toUpperCase();
    if (text === "M") return "MALE";
    if (text === "F") return "FEMALE";
    return text;
}

/** `true`/`false`, or `null` when the text isn't a recognised status. */
function parseStatus(value) {
    const text = cellText(value).toLowerCase();
    if (["", "active", "yes", "true", "1"].includes(text)) return true;
    if (["inactive", "no", "false", "0"].includes(text)) return false;
    return null;
}

function resolveGroup(values, lookup) {
    const city = cellText(values.city);
    const park = cellText(values.park);
    const group = cellText(values.group);

    const errors = [];
    if (!city) errors.push("City is required.");
    if (!park) errors.push("Park is required.");
    if (!group) errors.push("Group is required.");
    if (errors.length) return { errors };

    if (!lookup.cityKeys.has(pathKey(city))) {
        return { errors: [`City "${city}" was not found, or you don't have access to it.`] };
    }
    if (!lookup.parkKeys.has(pathKey(city, park))) {
        return { errors: [`Park "${park}" was not found in city "${city}".`] };
    }
    const groupDoc = lookup.byPath.get(pathKey(city, park, group));
    if (!groupDoc) {
        return { errors: [`Group "${group}" was not found in park "${park}".`] };
    }
    if (!groupDoc.isActive) {
        return { errors: [`Group "${group}" is inactive. Students can't be added to an inactive group.`] };
    }
    return { errors: [], group: groupDoc };
}

/**
 * Validates every row of an uploaded Atfal sheet without writing anything.
 * Returns the rows that can be inserted plus a per-row error list.
 */
async function analyseStudentFile(file, scope) {
    const rows = await readSheetRows(file, { sheetName: SHEET_NAME, columns: STUDENT_COLUMNS });
    const lookup = await loadGroupLookup(scope);

    const checked = rows.map(({ rowNumber, values }) => {
        const { errors: groupErrors, group } = resolveGroup(values, lookup);
        const { errors: fieldErrors, value } = validateNewStudentFields({
            name: cellText(values.name),
            fatherName: cellText(values.fatherName),
            dateOfBirth: parseSheetDate(values.dateOfBirth) ?? undefined,
            gender: parseGender(values.gender),
            contactNumber: cellText(values.contactNumber),
            address: cellText(values.address),
        });
        const errors = [...groupErrors, ...fieldErrors];

        const isActive = parseStatus(values.status);
        if (isActive === null) errors.push("Status must be Active or Inactive.");

        return { rowNumber, errors, group, student: { ...value, isActive } };
    });

    // Duplicates already in the database (same rule as the Add Student form).
    const candidateGroupIds = [...new Set(checked.filter((r) => !r.errors.length).map((r) => r.group._id.toString()))];
    const existingKeys = new Set();
    if (candidateGroupIds.length) {
        const existing = await Student.find({ group: { $in: candidateGroupIds }, isDeleted: { $ne: true } })
            .select("name fatherName dateOfBirth group")
            .lean();
        for (const s of existing) existingKeys.add(studentDuplicateKey(s.group, s.name, s.fatherName, s.dateOfBirth));
    }

    // ...and duplicates within the file itself (the first occurrence wins).
    const firstRowByKey = new Map();
    for (const row of checked) {
        if (row.errors.length) continue;
        const { name, fatherName, dateOfBirth } = row.student;
        const key = studentDuplicateKey(row.group._id, name, fatherName, dateOfBirth);
        if (existingKeys.has(key)) {
            row.errors.push("A student with this name, father's name, and date of birth already exists in this group.");
        } else if (firstRowByKey.has(key)) {
            row.errors.push(`Duplicate of row ${firstRowByKey.get(key)} in this file.`);
        } else {
            firstRowByKey.set(key, row.rowNumber);
        }
    }

    const valid = checked.filter((r) => !r.errors.length);
    const invalid = checked
        .filter((r) => r.errors.length)
        .map((r) => ({ row: r.rowNumber, name: r.student.name || "", messages: r.errors }));

    return { totalRows: rows.length, valid, invalid };
}

function summariseRow(row) {
    return {
        row: row.rowNumber,
        name: row.student.name,
        fatherName: row.student.fatherName,
        dateOfBirth: formatSheetDate(row.student.dateOfBirth),
        gender: row.student.gender,
        group: `${row.group.cityName} / ${row.group.parkName} / ${row.group.name}`,
        isActive: row.student.isActive,
    };
}

function handleImportError(res, error) {
    if (error instanceof ImportFileError) {
        return responseHandler.validationError(res, error.messages, "The file could not be imported.");
    }
    return responseHandler.error(res, error);
}

// ================================ Template ================================

exports.downloadTemplate = async (req, res) => {
    try {
        const lookup = await loadGroupLookup(req.scope);
        const activeGroups = lookup.groups
            .filter((g) => g.isActive)
            .sort((a, b) =>
                a.cityName.localeCompare(b.cityName) || a.parkName.localeCompare(b.parkName) || a.name.localeCompare(b.name)
            );
        const unique = (values) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Atfal Al-Burhan";

        const dataSheet = addDataSheet(workbook, { name: SHEET_NAME, columns: STUDENT_COLUMNS, markRequired: true });

        addInstructionsSheet(workbook, {
            title: "How to import Atfal",
            steps: [
                `Fill one student per row in the "${SHEET_NAME}" sheet, starting from row 2. Columns marked * are required.`,
                "City, Park and Group must match an existing group exactly (capital letters don't matter). See the \"Valid Groups\" sheet.",
                "Dates go in as DD/MM/YYYY, e.g. 15/03/2016.",
                `Up to ${MAX_IMPORT_ROWS.toLocaleString()} rows per file. Save as .xlsx (or .csv) and upload it on the Atfal page.`,
                "You'll see a preview with any problems before anything is saved. Students already in the same group are skipped.",
            ],
            columns: STUDENT_COLUMNS,
        });

        const groupsSheet = workbook.addWorksheet("Valid Groups", { views: [{ state: "frozen", ySplit: 1 }] });
        groupsSheet.columns = [
            { header: "City", key: "city", width: 18 },
            { header: "Park", key: "park", width: 26 },
            { header: "Group", key: "group", width: 26 },
        ];
        groupsSheet.getRow(1).font = { bold: true };
        activeGroups.forEach((g) => groupsSheet.addRow({ city: g.cityName, park: g.parkName, group: g.name }));

        const ranges = addListsSheet(workbook, {
            City: unique(activeGroups.map((g) => g.cityName)),
            Park: unique(activeGroups.map((g) => g.parkName)),
            Group: unique(activeGroups.map((g) => g.name)),
        });
        if (ranges.City) addListValidation(dataSheet, "city", ranges.City, { message: "Choose a city from the list." });
        if (ranges.Park) addListValidation(dataSheet, "park", ranges.Park, { message: "Choose a park from the list." });
        if (ranges.Group) addListValidation(dataSheet, "group", ranges.Group, { message: "Choose a group from the list." });
        addListValidation(dataSheet, "gender", GENDER_VALUES, { message: "Gender must be MALE or FEMALE." });
        addListValidation(dataSheet, "status", ["Active", "Inactive"], { message: "Status must be Active or Inactive." });

        return await sendWorkbook(res, workbook, "atfal-import-template");
    } catch (error) {
        return responseHandler.error(res, error);
    }
};

// ================================= Import =================================

exports.previewImport = async (req, res) => {
    try {
        const { totalRows, valid, invalid } = await analyseStudentFile(req.file, req.scope);
        return responseHandler.success(
            res,
            {
                fileName: req.file.originalname,
                totalRows,
                validCount: valid.length,
                invalidCount: invalid.length,
                errors: invalid,
                sample: valid.slice(0, PREVIEW_SAMPLE_SIZE).map(summariseRow),
            },
            "File checked successfully."
        );
    } catch (error) {
        return handleImportError(res, error);
    }
};

/**
 * Re-validates the uploaded file (the server keeps no state between preview
 * and import) and inserts only the valid rows. Invalid rows are skipped and
 * reported back, matching what the preview showed.
 */
exports.importStudents = async (req, res) => {
    try {
        const { totalRows, valid, invalid } = await analyseStudentFile(req.file, req.scope);
        if (!valid.length) {
            return responseHandler.validationError(
                res,
                ["None of the rows in this file can be imported. Fix the errors shown in the preview and try again."],
                "Nothing to import."
            );
        }

        const docs = valid.map(({ student, group }) => ({ ...student, group: group._id }));
        // Every row was validated above; ordered:false lets the rest still go
        // in should one row hit a race (e.g. a group deactivated mid-import).
        let importedCount;
        try {
            const inserted = await Student.insertMany(docs, { ordered: false });
            importedCount = inserted.length;
        } catch (error) {
            if (Array.isArray(error.insertedDocs)) {
                importedCount = error.insertedDocs.length;
            } else {
                throw error;
            }
        }

        return responseHandler.success(
            res,
            {
                totalRows,
                importedCount,
                skippedCount: totalRows - importedCount,
                errors: invalid,
            },
            `${importedCount} ${importedCount === 1 ? "student" : "students"} imported successfully.`,
            201
        );
    } catch (error) {
        return handleImportError(res, error);
    }
};

// ================================= Export =================================

const STUDENT_POPULATE = {
    path: "group",
    select: "name park",
    populate: GROUP_LOOKUP_POPULATE,
};

exports.exportStudents = async (req, res) => {
    try {
        const format = req.query.format === "csv" ? "csv" : "xlsx";
        const filter = await buildStudentListFilter(req);
        const students = await Student.find(filter).populate(STUDENT_POPULATE).sort({ name: 1 }).limit(EXPORT_ROW_CAP).lean();
        if (!students.length) {
            return responseHandler.notFound(res, "There are no students to export for these filters.");
        }

        const rows = students.map((s) => ({
            city: s.group?.park?.city?.name ?? "",
            park: s.group?.park?.name ?? "",
            group: s.group?.name ?? "",
            name: s.name,
            fatherName: s.fatherName,
            // A real date in Excel; DD/MM/YYYY text in CSV (re-importable either way).
            dateOfBirth: format === "xlsx" ? s.dateOfBirth : formatSheetDate(s.dateOfBirth),
            gender: s.gender,
            contactNumber: s.contactNumber,
            address: s.address,
            status: s.isActive ? "Active" : "Inactive",
        }));

        const filename = `atfal-${new Date().toISOString().slice(0, 10)}`;
        if (format === "csv") {
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
            return res.status(200).send(toCsv(rows, STUDENT_COLUMNS));
        }

        const workbook = new ExcelJS.Workbook();
        const sheet = addDataSheet(workbook, { name: SHEET_NAME, columns: STUDENT_COLUMNS });
        sheet.addRows(rows);
        return await sendWorkbook(res, workbook, filename);
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "There are no students to export for these filters.");
        }
        return responseHandler.error(res, error);
    }
};
