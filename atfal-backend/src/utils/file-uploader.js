const path = require("path");
const multer = require("multer");
const { responseHandler } = require(`${__utils}/responseHandler`);

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;
const SPREADSHEET_EXTENSIONS = [".xlsx", ".csv"];

/** Lowercased extension of an uploaded file's original name, e.g. ".xlsx". */
function fileExtension(file) {
    return path.extname(file?.originalname || "").toLowerCase();
}

// Memory storage: import files are small (capped below) and are parsed and
// discarded within the same request, so nothing ever needs to touch disk.
const spreadsheetUploader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SPREADSHEET_BYTES, files: 1 },
    fileFilter: (req, file, callback) => {
        if (!SPREADSHEET_EXTENSIONS.includes(fileExtension(file))) {
            const error = new Error("Only .xlsx or .csv files are accepted.");
            error.code = "INVALID_FILE_TYPE";
            return callback(error);
        }
        callback(null, true);
    },
}).single("file");

/**
 * Accepts a single `.xlsx` / `.csv` upload in the multipart field `file` and
 * exposes it as `req.file` (with `req.file.buffer`). Upload problems are
 * turned into this API's normal validation-error shape instead of a 500.
 */
function uploadSpreadsheet(req, res, next) {
    spreadsheetUploader(req, res, (error) => {
        if (error) {
            if (error.code === "LIMIT_FILE_SIZE") {
                const maxMb = MAX_SPREADSHEET_BYTES / (1024 * 1024);
                return responseHandler.validationError(res, [`File is too large. The maximum size is ${maxMb} MB.`], "Upload failed.");
            }
            if (error.code === "INVALID_FILE_TYPE") {
                return responseHandler.validationError(res, [error.message], "Upload failed.");
            }
            if (error.code === "LIMIT_UNEXPECTED_FILE") {
                return responseHandler.validationError(res, ["Upload the spreadsheet in a single field named \"file\"."], "Upload failed.");
            }
            return responseHandler.validationError(res, [error.message || "Upload failed."], "Upload failed.");
        }
        if (!req.file) {
            return responseHandler.validationError(res, ["Please choose a .xlsx or .csv file to upload."], "Upload failed.");
        }
        next();
    });
}

module.exports = { uploadSpreadsheet, fileExtension, MAX_SPREADSHEET_BYTES };
