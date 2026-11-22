const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
    destination: function (req, file, cb) { cb(null, uploadDir) },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'proof-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, 
    fileFilter: function (req, file, cb) {
        const filetypes = /jpeg|jpg|png/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        if (mimetype && extname) return cb(null, true);
        cb(new Error("Lỗi bảo mật: Chỉ cho phép tải lên file ảnh (JPG, PNG)!"));
    }
});

const handleUploadError = (err, req, res, next) => {
    if (err instanceof multer.MulterError || err.message.includes('bảo mật')) {
        return res.status(400).json({ success: false, message: err.message });
    }
    next(err);
};

const validateUploadedImages = (req, res, next) => {
    const files = req.files || (req.file ? [req.file] : []);
    for (const file of files) {
        const header = fs.readFileSync(file.path).subarray(0, 8);
        const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
        const isPng = header.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
        if (!isJpeg && !isPng) {
            for (const uploaded of files) {
                try { fs.unlinkSync(uploaded.path); } catch { /* already removed */ }
            }
            return res.status(400).json({ success: false, message: 'File content is not a valid JPG or PNG image.' });
        }
    }
    next();
};

const discardUploadedFiles = (req) => {
    const files = req.files || (req.file ? [req.file] : []);
    for (const file of files) {
        try { fs.unlinkSync(file.path); } catch { /* already removed */ }
    }
};

module.exports = { upload, handleUploadError, validateUploadedImages, discardUploadedFiles };
