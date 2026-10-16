import multer from "multer";
export const upload = multer({
    storage: multer.memoryStorage(),
    // The file and field limits already bound the request. An exact parts limit
    // rejects the normal three-part browser form at its final boundary.
    limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 2, fieldSize: 80000 },
    fileFilter: (_req, file, callback) => {
        if (!file.originalname.toLowerCase().endsWith(".pdf") || (file.mimetype !== "application/pdf" && file.mimetype !== "application/octet-stream")) {
            callback(new Error("Only PDF resumes are supported."));
            return;
        }
        callback(null, true);
    },
});
