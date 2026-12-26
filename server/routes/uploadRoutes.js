const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const { protectSeller } = require('../middleware/authMiddleware');
const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// 1. Storage Configuration
const storage = multer.diskStorage({
    destination(req, file, cb) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        cb(null, UPLOADS_DIR);
    },
    filename(req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${file.fieldname}-${Date.now()}-${crypto.randomUUID()}${ext}`);
    }
});

// 2. Validate File Type (Strict Image Allowlist)
function checkFileType(file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();

    if (ALLOWED_IMAGE_EXTS.has(ext) && ALLOWED_IMAGE_MIMES.has(mime)) {
        return cb(null, true);
    }
    return cb(new Error('Images only! Allowed formats: JPG, PNG, WebP.'));
}

// 3. Initialize Multer with size and file-count limits
const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB per image
        files: 6,
    },
    fileFilter: function(req, file, cb) {
        checkFileType(file, cb);
    }
});

// 4. Protected product image upload endpoint (approved active sellers only)
router.post('/', protectSeller, upload.array('images', 6), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).send({ message: 'No images uploaded' });
    }

    const imagePaths = req.files.map((file) => `/uploads/${file.filename}`);
    return res.status(200).send(imagePaths);
});

module.exports = router;
