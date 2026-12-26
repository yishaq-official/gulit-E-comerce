const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const PRIVATE_KYC_DIR = path.join(__dirname, '..', 'private_uploads', 'kyc');
const PUBLIC_UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

const ALLOWED_KYC_EXTS = new Set(['.jpg', '.jpeg', '.png', '.pdf']);
const ALLOWED_KYC_MIMES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

const ensureDir = (dirPath) => {
  fs.mkdirSync(dirPath, { recursive: true });
};

// 1. Configure Private Storage Destination and Filename for KYC documents
const storage = multer.diskStorage({
  destination(req, file, cb) {
    ensureDir(PRIVATE_KYC_DIR);
    cb(null, PRIVATE_KYC_DIR);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

// 2. Validate File Types (Strict allowlist: JPEG, PNG, PDF)
function checkFileType(file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();

  if (ALLOWED_KYC_EXTS.has(ext) && ALLOWED_KYC_MIMES.has(mime)) {
    return cb(null, true);
  }
  return cb(new Error('Invalid file type! Only JPG, PNG images and PDFs are allowed.'));
}

// 3. Initialize Multer with size and file-count limits
const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per document
    files: 3,
  },
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  },
});

// 4. Create the specific middleware for Seller Registration
// This strictly expects these exact three field names from the frontend form
const uploadSellerDocs = upload.fields([
  { name: 'idCardImage', maxCount: 1 },
  { name: 'merchantLicenseImage', maxCount: 1 },
  { name: 'taxReceiptImage', maxCount: 1 },
]);

module.exports = {
  uploadSellerDocs,
  PRIVATE_KYC_DIR,
  PUBLIC_UPLOADS_DIR,
};
