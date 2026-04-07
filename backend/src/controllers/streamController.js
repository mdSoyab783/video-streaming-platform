const { db } = require('../models/database');
const fs = require('fs');
const path = require('path');

const streamVideo = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Get video metadata
        db.get('SELECT * FROM videos WHERE id = ?', [id], async (err, video) => {
            if (err || !video) {
                return res.status(404).json({ error: 'Video not found' });
            }
            
            // Update view count
            db.run('UPDATE videos SET views = views + 1 WHERE id = ?', [id]);
            
            // Get video file path
            const videoPath = path.join(__dirname, '../../uploads', video.file_path);
            
            // Check if file exists
            if (!fs.existsSync(videoPath)) {
                return res.status(404).json({ error: 'Video file not found' });
            }
            
            // Get file stats
            const stat = fs.statSync(videoPath);
            const fileSize = stat.size;
            const range = req.headers.range;
            
            // Handle range requests (for seeking)
            if (range) {
                const parts = range.replace(/bytes=/, "").split("-");
                const start = parseInt(parts[0], 10);
                const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
                const chunksize = (end - start) + 1;
                const file = fs.createReadStream(videoPath, { start, end });
                const head = {
                    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': chunksize,
                    'Content-Type': 'video/mp4',
                };
                res.writeHead(206, head);
                file.pipe(res);
            } else {
                const head = {
                    'Content-Length': fileSize,
                    'Content-Type': 'video/mp4',
                    'Accept-Ranges': 'bytes',
                };
                res.writeHead(200, head);
                fs.createReadStream(videoPath).pipe(res);
            }
        });
    } catch (error) {
        console.error('Stream error:', error);
        res.status(500).json({ error: error.message });
    }
};

module.exports = { streamVideo };
