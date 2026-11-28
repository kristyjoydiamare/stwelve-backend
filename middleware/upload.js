const multer = require("multer");
const path = require("path");
const fs = require("fs");

// =====================================
// UPLOAD FOLDER
// =====================================

const uploadFolder = path.join(__dirname, "../uploads");

// Automatically create uploads folder if missing
if (!fs.existsSync(uploadFolder)) {
    fs.mkdirSync(uploadFolder, { recursive: true });
}

// =====================================
// FILE STORAGE
// =====================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadFolder);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const uniqueName =
            Date.now() + "-" +
            require("crypto").randomBytes(8).toString("hex") +
            extension;

        cb(null, uniqueName);
    }
});

// =====================================
// ALLOWED IMAGE TYPES
// =====================================

const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const fileFilter = (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const validExtension = allowedExtensions.includes(extension);
    const validMimeType = allowedMimeTypes.includes(file.mimetype);

    if (validExtension && validMimeType) {
        return cb(null, true);
    }

    cb(
        new Error(
            "Invalid image format. Please upload JPG, JPEG, PNG, or WEBP."
        )
    );
};

// =====================================
// MULTER CONFIGURATION
// =====================================

const upload = multer({
    storage,
    fileFilter,

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});

module.exports = upload;
