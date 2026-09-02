const ExcelJS = require("exceljs");

/** Applies to every report's unpaginated export query — a sane ceiling so a
 * near-unfiltered export can't try to stream an unbounded number of rows. */
const EXPORT_ROW_CAP = 10000;

function csvEscapeField(value) {
    const str = value === null || value === undefined ? "" : String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

/**
 * `columns`: [{key, label}]. `rows`: plain objects keyed by `column.key`.
 * RFC 4180 quoting, CRLF line endings, and a leading UTF-8 BOM so Excel
 * renders non-ASCII names (Arabic/Urdu, etc.) correctly instead of mojibake.
 */
function toCsv(rows, columns) {
    const header = columns.map((c) => csvEscapeField(c.label)).join(",");
    const lines = rows.map((row) => columns.map((c) => csvEscapeField(row[c.key])).join(","));
    return "﻿" + [header, ...lines].join("\r\n") + "\r\n";
}

/**
 * Streams an .xlsx workbook directly to `res` rather than buffering it in
 * memory — relevant at the `EXPORT_ROW_CAP` ceiling. Caller sets
 * Content-Type/Content-Disposition before calling this.
 */
async function streamXlsx(res, { sheetName, columns, rows }) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(sheetName);
    sheet.columns = columns.map((c) => ({ header: c.label, key: c.key, width: 20 }));
    sheet.getRow(1).font = { bold: true };
    sheet.addRows(rows);
    await workbook.xlsx.write(res);
    res.end();
}

module.exports = { toCsv, streamXlsx, EXPORT_ROW_CAP };
