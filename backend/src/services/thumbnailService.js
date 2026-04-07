const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

const THUMBNAIL_DIR = path.join(__dirname, '../../uploads/thumbnails');

// Ensure thumbnail directory exists
if (!fs.existsSync(THUMBNAIL_DIR)) {
    fs.mkdirSync(THUMBNAIL_DIR, { recursive: true });
}

const generateThumbnail = (videoPath, videoId) => {
    return new Promise((resolve, reject) => {
        const thumbnailPath = path.join(THUMBNAIL_DIR, `${videoId}.jpg`);
        
        ffmpeg(videoPath)
            .screenshots({
                timestamps: ['00:00:01'], // Take screenshot at 1 second
                filename: `${videoId}.jpg`,
                folder: THUMBNAIL_DIR,
                size: '320x180'
            })
            .on('end', () => {
                console.log(`Thumbnail generated for ${videoId}`);
                resolve(`thumbnails/${videoId}.jpg`);
            })
            .on('error', (err) => {
                console.error('Error generating thumbnail:', err);
                reject(err);
            });
    });
};

const getThumbnailPath = (videoId) => {
    return path.join(THUMBNAIL_DIR, `${videoId}.jpg`);
};

module.exports = { generateThumbnail, getThumbnailPath };
