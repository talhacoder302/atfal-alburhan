const { Readable } = require("stream");
const ExcelJS = require("exceljs");
const { fileExtension } = require(`${__utils}/file-uploader`);

/** Hard ceiling on data rows in one import file — keeps validation and the
 * resulting insert comfortably inside a single request. */
const MAX_IMPORT_ROWS = 2000;
const EXCEL_DATE_FORMAT = "dd/mm/yyyy";
const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const HEADER_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8F0EA" } };
const REQUIRED_HEADER_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFCFE3D4" } };

/**
 * A file-level problem (unreadable file, missing columns, too many rows) as
 * opposed to a per-row validation error. Controllers turn it into a 400.
 */
class ImportFileError extends Error {
    constructor(messages) {
        const list = Array.isArray(messages) ? messages : [messages];
        super(list[0]);
        this.name = "ImportFileError";
        this.messages = list;
    }
}

/** "Father's Name *" / "fathername" / "FATHER NAME" all normalize to "fathersname"-ish keys. */
function normalizeHeader(value) {
    return String(value ?? "")
        .replace(/^﻿/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

/** Case- and whitespace-insensitive key for matching names typed into a sheet. */
function normalizeName(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Unwraps exceljs rich text / hyperlink / formula cells into a plain value. */
function cellToValue(value) {
    if (value === null || value === undefined) return "";
    if (value instanceof Date) return value;
    if (typeof value === "object") {
        if (Array.isArray(value.richText)) return value.richText.map((part) => part.text).join("");
        if ("result" in value) return cellToValue(value.result);
        if ("text" in value) return cellToValue(value.text);
        if ("error" in value) return "";
        return "";
    }
    return value;
}

function pad2(n) {
    return String(n).padStart(2, "0");
}

/** DD/MM/YYYY from the UTC calendar date — dates are stored at UTC midnight. */
function formatSheetDate(date) {
    if (!date) return "";
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** Any cell value as trimmed text (dates rendered DD/MM/YYYY). */
function cellText(value) {
    if (value instanceof Date) return formatSheetDate(value);
    if (value === null || value === undefined) return "";
    return String(value).trim();
}

function utcDate(year, month, day) {
    const date = new Date(Date.UTC(year, month - 1, day));
    // Rejects rollovers such as 31/02/2016 becoming 02/03/2016.
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        return new Date(NaN);
    }
    return date;
}

/**
 * Reads a date typed into a sheet. Accepts a real Excel date cell, an Excel
 * serial number, `DD/MM/YYYY` (also `-` or `.` separators) or `YYYY-MM-DD`.
 * Ambiguous US-style input is deliberately NOT guessed at.
 *
 * Returns `null` for an empty cell, otherwise a Date at UTC midnight — an
 * *invalid* Date (NaN) when the text can't be read, so callers can report it.
 */
function parseSheetDate(value) {
    if (value === null || value === undefined || value === "") return null;

    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return new Date(NaN);
        return utcDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
    }

    if (typeof value === "number") {
        // Excel serial day number (1900 date system); 25569 = 1970-01-01.
        if (value <= 0 || value > 2958465) return new Date(NaN);
        const date = new Date(Math.round((value - 25569) * 86400000));
        return utcDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }

    const text = String(value).trim();
    if (!text) return null;

    let match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (match) return utcDate(Number(match[3]), Number(match[2]), Number(match[1]));

    match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) return utcDate(Number(match[1]), Number(match[2]), Number(match[3]));

    return new Date(NaN);
}

async function loadWorkbook(file) {
    const workbook = new ExcelJS.Workbook();
    try {
        if (fileExtension(file) === ".csv") {
            // Identity `map`: exceljs would otherwise turn "03001234567" into
            // the number 3001234567 (dropping the leading zero) and guess at
            // dates using US ordering.
            await workbook.csv.read(Readable.from(file.buffer), { map: (value) => value });
        } else {
            await workbook.xlsx.load(file.buffer);
        }
    } catch {
        throw new ImportFileError("The file could not be read. Make sure it is a valid .xlsx or .csv file.");
    }
    return workbook;
}

function pickDataSheet(workbook, sheetName) {
    const byName = workbook.worksheets.find((ws) => normalizeHeader(ws.name) === normalizeHeader(sheetName));
    if (byName) return byName;
    return workbook.worksheets.find((ws) => ws.state !== "hidden" && ws.state !== "veryHidden") || workbook.worksheets[0];
}

/**
 * Parses an uploaded `.xlsx`/`.csv` against a column definition list
 * (`[{ key, label, required }]`). Headers are matched by label or key,
 * ignoring case, spaces and punctuation, so "Father's Name *" matches.
 *
 * Returns `[{ rowNumber, values: { [key]: rawValue } }]` for every non-blank
 * row. Throws ImportFileError for problems with the file as a whole.
 */
async function readSheetRows(file, { sheetName, columns }) {
    const workbook = await loadWorkbook(file);
    const sheet = pickDataSheet(workbook, sheetName);
    if (!sheet) throw new ImportFileError("The file has no sheets.");

    const keyByHeader = new Map();
    for (const column of columns) {
        keyByHeader.set(normalizeHeader(column.label), column.key);
        keyByHeader.set(normalizeHeader(column.key), column.key);
    }

    const keyByColumnNumber = new Map();
    const seenKeys = new Set();
    sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
        const key = keyByHeader.get(normalizeHeader(cellText(cellToValue(cell.value))));
        if (key && !seenKeys.has(key)) {
            keyByColumnNumber.set(colNumber, key);
            seenKeys.add(key);
        }
    });

    const missing = columns.filter((c) => c.required && !seenKeys.has(c.key)).map((c) => c.label);
    if (missing.length) {
        throw new ImportFileError(
            `Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. ` +
                "Download the template to see the expected headers in row 1."
        );
    }

    const rows = [];
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        if (rowNumber === 1) return;
        const values = {};
        let hasValue = false;
        for (const [colNumber, key] of keyByColumnNumber) {
            const value = cellToValue(row.getCell(colNumber).value);
            values[key] = value;
            if (cellText(value) !== "") hasValue = true;
        }
        if (hasValue) rows.push({ rowNumber, values });
    });

    if (rows.length === 0) {
        throw new ImportFileError("The file has no data rows. Add your rows below the header row and try again.");
    }
    if (rows.length > MAX_IMPORT_ROWS) {
        throw new ImportFileError(
            `The file has ${rows.length.toLocaleString()} rows. Import at most ${MAX_IMPORT_ROWS.toLocaleString()} rows at a time — split it into smaller files.`
        );
    }
    return rows;
}

/**
 * Adds a formatted data sheet (bold frozen header, column widths, text/date
 * formats) — shared by import templates and Excel exports so an export opens
 * looking exactly like the template.
 */
function addDataSheet(workbook, { name, columns, markRequired = false }) {
    const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = columns.map((c) => ({
        header: markRequired && c.required ? `${c.label} *` : c.label,
        key: c.key,
        width: c.width || 20,
        style: c.format === "text" ? { numFmt: "@" } : c.format === "date" ? { numFmt: EXCEL_DATE_FORMAT } : {},
    }));
    const header = sheet.getRow(1);
    header.font = { bold: true };
    header.height = 20;
    header.eachCell((cell, colNumber) => {
        const column = columns[colNumber - 1];
        cell.fill = markRequired && column?.required ? REQUIRED_HEADER_FILL : HEADER_FILL;
        cell.numFmt = "General";
        cell.alignment = { vertical: "middle" };
    });
    return sheet;
}

/**
 * Restricts a column (rows 2..MAX_IMPORT_ROWS+1) to a dropdown list. `source`
 * is either an array of short literal values or a sheet range formula such
 * as `Lists!$A$2:$A$40`.
 */
function addListValidation(sheet, columnKey, source, { title, message } = {}) {
    const letter = sheet.getColumn(columnKey).letter;
    const formula = Array.isArray(source) ? `"${source.join(",")}"` : source;
    sheet.dataValidations.add(`${letter}2:${letter}${MAX_IMPORT_ROWS + 1}`, {
        type: "list",
        allowBlank: true,
        formulae: [formula],
        showErrorMessage: true,
        errorStyle: "error",
        errorTitle: title || "Invalid value",
        error: message || "Choose a value from the list.",
    });
}

/**
 * Hidden "Lists" sheet holding dropdown sources. `lists` is
 * `{ [name]: string[] }`; returns `{ [name]: "Lists!$X$2:$X$n" | null }`
 * (null when a list is empty, so no dropdown should be added).
 */
function addListsSheet(workbook, lists) {
    const sheet = workbook.addWorksheet("Lists", { state: "hidden" });
    const ranges = {};
    Object.entries(lists).forEach(([name, values], index) => {
        const column = sheet.getColumn(index + 1);
        column.values = [name, ...values];
        ranges[name] = values.length ? `Lists!$${column.letter}$2:$${column.letter}$${values.length + 1}` : null;
    });
    return ranges;
}

/**
 * An "Instructions" sheet: a short how-to followed by one line per column
 * (required?, allowed values, example).
 */
function addInstructionsSheet(workbook, { title, steps, columns }) {
    const sheet = workbook.addWorksheet("Instructions");
    sheet.columns = [{ width: 22 }, { width: 12 }, { width: 60 }, { width: 22 }];

    sheet.addRow([title]).font = { bold: true, size: 14 };
    sheet.addRow([]);
    steps.forEach((step, i) => sheet.addRow([`${i + 1}. ${step}`]));
    sheet.addRow([]);

    const header = sheet.addRow(["Column", "Required", "What to enter", "Example"]);
    header.font = { bold: true };
    header.eachCell((cell) => {
        cell.fill = HEADER_FILL;
    });
    for (const c of columns) {
        const row = sheet.addRow([c.label, c.required ? "Yes" : "No", c.help || "", c.example || ""]);
        row.getCell(3).alignment = { wrapText: true, vertical: "top" };
        row.getCell(4).numFmt = "@";
    }
    return sheet;
}

/** Streams a workbook as an .xlsx download. */
async function sendWorkbook(res, workbook, filename) {
    res.setHeader("Content-Type", XLSX_CONTENT_TYPE);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
}

module.exports = {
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
};
