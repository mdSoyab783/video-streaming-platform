const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Simple storage config
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../../uploads/test');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage: storage }).single('video');

const simpleUpload = (req, res) => {
    upload(req, res, (err) => {
        if (err) {
            console.error('Upload error:', err);
            return res.status(500).json({ error: err.message });
        }
        
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        console.log('File uploaded:', req.file);
        
        res.json({
            success: true,
            message: 'File uploaded successfully',
            file: {
                name: req.file.filename,
                size: req.file.size,
                path: req.file.path
            }
        });
    });
};

module.exports = { simpleUpload };
