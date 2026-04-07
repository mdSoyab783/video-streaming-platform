const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const { db } = require('../models/database');

const uploadDir = path.join(__dirname, '../../uploads/videos');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const videoId = uuidv4();
        req.videoId = videoId;
        const ext = path.extname(file.originalname);
        cb(null, videoId + ext);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 500 * 1024 * 1024 } // 500MB
}).single('video');

const uploadVideo = (req, res) => {
    upload(req, res, async (err) => {
        if (err) {
            console.error('Upload error:', err);
            return res.status(400).json({ error: err.message });
        }
        
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        const { title, description, category, tags } = req.body;
        const videoId = req.videoId;
        
        if (!title || title.trim() === '') {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: 'Title is required' });
        }
        
        let userId = 1;
        const token = req.headers.authorization?.split(' ')[1];
        if (token) {
            try {
                const jwt = require('jsonwebtoken');
                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_super_secret_key');
                userId = decoded.userId;
            } catch(e) {}
        }
        
        const filePath = `videos/${req.file.filename}`;
        
        db.run(
            `INSERT INTO videos (id, user_id, title, description, file_path, file_size, category, tags)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [videoId, userId, title, description || '', filePath, req.file.size, category || 'Other', tags || ''],
            function(dbErr) {
                if (dbErr) {
                    console.error('DB error:', dbErr);
                    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
                    return res.status(500).json({ error: 'Database error' });
                }
                
                res.json({
                    success: true,
                    message: 'Video uploaded successfully',
                    videoId: videoId
                });
            }
        );
    });
};

module.exports = { uploadVideo };
