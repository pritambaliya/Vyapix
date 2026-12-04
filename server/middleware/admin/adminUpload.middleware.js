import path from "node:path";
import multer from "multer";

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_BANNER_BYTES = 5 * 1024 * 1024;

const uploadBanner = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_BANNER_BYTES,
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        if (ALLOWED_EXTENSIONS.includes(ext) && ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            cb(null, true);
            return;
        }
        cb(new Error("Only JPG, JPEG, PNG, and WEBP banner images are allowed"));
    },
});

export const handleAdBannerUpload = (req, res, next) => {
    uploadBanner.single("banner")(req, res, (err) => {
        if (!err) {
            return next();
        }
        if (err instanceof multer.MulterError) {
            const msg =
                err.code === "LIMIT_FILE_SIZE"
                    ? "Banner image size must be less than 5MB"
                    : "Invalid banner image upload";
            return res.status(400).json({
                success: false,
                message: msg,
                errors: { banner: msg },
            });
        }
        const message = err?.message || "Invalid banner image";
        return res.status(400).json({
            success: false,
            message,
            errors: { banner: message },
        });
    });
};
