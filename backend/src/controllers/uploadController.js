const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const { db } = require('../models/database');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../uploads/videos');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const videoId = uuidv4();
        req.videoId = videoId;
        const ext = path.extname(file.originalname);
        cb(null, videoId + ext);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 500 * 1024 * 1024 }
}).single('video');

const handleUpload = (req, res) => {
    upload(req, res, function(err) {
        if (err) {
            console.error('Multer error:', err);
            return res.status(400).json({ error: err.message });
        }
        
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        // Get form data
        const title = req.body.title || 'Untitled';
        const description = req.body.description || '';
        const category = req.body.category || 'Other';
        const tags = req.body.tags || '';
        const videoId = req.videoId;
        
        console.log('Saving video:', { videoId, title, category, fileSize: req.file.size });
        
        // Save to database
        const filePath = `videos/${req.file.filename}`;
        
        db.run(
            `INSERT INTO videos (id, title, description, file_path, file_size, category, tags, user_id, views)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [videoId, title, description, filePath, req.file.size, category, tags, 1, 0],
            function(dbErr) {
                if (dbErr) {
                    console.error('Database error:', dbErr);
                    // Delete the uploaded file if database fails
                    if (fs.existsSync(req.file.path)) {
                        fs.unlinkSync(req.file.path);
                    }
                    return res.status(500).json({ error: 'Database error: ' + dbErr.message });
                }
                
                console.log('Video saved to database successfully!');
                
                // Return success response
                return res.status(200).json({ 
                    success: true, 
                    message: 'Video uploaded successfully',
                    videoId: videoId
                });
            }
        );
    });
};

module.exports = { upload, handleUpload };
