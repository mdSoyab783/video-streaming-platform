const fs = require('fs');
const path = require('path');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
const VIDEOS_DIR = path.join(UPLOAD_DIR, 'videos');

// Ensure directories exist
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
if (!fs.existsSync(VIDEOS_DIR)) {
    fs.mkdirSync(VIDEOS_DIR, { recursive: true });
}

const uploadVideo = async (file, videoId) => {
    return new Promise((resolve, reject) => {
        try {
            const fileExtension = path.extname(file.originalname);
            const objectName = `videos/${videoId}${fileExtension}`;
            const fullPath = path.join(UPLOAD_DIR, objectName);
            
            // Copy file from temp to permanent location
            const readStream = fs.createReadStream(file.path);
            const writeStream = fs.createWriteStream(fullPath);
            
            readStream.pipe(writeStream);
            
            writeStream.on('finish', () => {
                resolve(objectName);
            });
            
            writeStream.on('error', (err) => {
                reject(err);
            });
        } catch (error) {
            reject(error);
        }
    });
};

const getVideoStream = async (objectName) => {
    const fullPath = path.join(UPLOAD_DIR, objectName);
    if (!fs.existsSync(fullPath)) {
        throw new Error('Video file not found');
    }
    return fs.createReadStream(fullPath);
};

const deleteVideo = async (objectName) => {
    const fullPath = path.join(UPLOAD_DIR, objectName);
    if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
    }
};

module.exports = { uploadVideo, getVideoStream, deleteVideo, UPLOAD_DIR };
