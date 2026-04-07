const { db } = require('../models/database');
const fs = require('fs');
const path = require('path');

const getVideos = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        db.all(`
            SELECT 
                v.*, 
                u.username,
                COUNT(DISTINCT l.id) as likes,
                COUNT(DISTINCT c.id) as comment_count
            FROM videos v
            JOIN users u ON v.user_id = u.id
            LEFT JOIN likes l ON v.id = l.video_id AND l.type = 'like'
            LEFT JOIN comments c ON v.id = c.video_id
            GROUP BY v.id
            ORDER BY v.created_at DESC
            LIMIT ? OFFSET ?
        `, [limit, offset], (err, rows) => {
            if (err) {
                console.error('DB Error:', err);
                return res.status(500).json({ error: err.message });
            }
            
            db.get('SELECT COUNT(*) as count FROM videos', [], (err, countResult) => {
                const total = countResult ? countResult.count : 0;
                res.json({
                    videos: rows || [],
                    pagination: {
                        page,
                        limit,
                        total,
                        pages: Math.ceil(total / limit)
                    }
                });
            });
        });
    } catch (error) {
        console.error('List error:', error);
        res.status(500).json({ error: error.message });
    }
};

const getVideoById = async (req, res) => {
    try {
        const { id } = req.params;
        db.get(`
            SELECT 
                v.*, 
                u.username,
                COUNT(DISTINCT l.id) as likes,
                COUNT(DISTINCT l2.id) as dislikes,
                COUNT(DISTINCT c.id) as comment_count
            FROM videos v
            JOIN users u ON v.user_id = u.id
            LEFT JOIN likes l ON v.id = l.video_id AND l.type = 'like'
            LEFT JOIN likes l2 ON v.id = l2.video_id AND l2.type = 'dislike'
            LEFT JOIN comments c ON v.id = c.video_id
            WHERE v.id = ?
            GROUP BY v.id
        `, [id], (err, row) => {
            if (err) {
                console.error('DB Error:', err);
                return res.status(500).json({ error: err.message });
            }
            if (!row) {
                return res.status(404).json({ error: 'Video not found' });
            }
            res.json(row);
        });
    } catch (error) {
        console.error('Get video error:', error);
        res.status(500).json({ error: error.message });
    }
};

const deleteVideo = async (req, res) => {
    try {
        const { id } = req.params;
        
        db.get('SELECT * FROM videos WHERE id = ?', [id], async (err, video) => {
            if (err || !video) {
                return res.status(404).json({ error: 'Video not found' });
            }
            
            // Delete file
            const videoPath = path.join(__dirname, '../../uploads', video.file_path);
            if (fs.existsSync(videoPath)) {
                fs.unlinkSync(videoPath);
            }
            
            // Delete thumbnail
            const thumbnailPath = path.join(__dirname, '../../uploads/thumbnails', `${id}.jpg`);
            if (fs.existsSync(thumbnailPath)) {
                fs.unlinkSync(thumbnailPath);
            }
            
            // Delete from database
            db.run('DELETE FROM likes WHERE video_id = ?', [id]);
            db.run('DELETE FROM comments WHERE video_id = ?', [id]);
            db.run('DELETE FROM playlist_videos WHERE video_id = ?', [id]);
            db.run('DELETE FROM videos WHERE id = ?', [id], function(err) {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json({ success: true, message: 'Video deleted successfully' });
            });
        });
    } catch (error) {
        console.error('Delete error:', error);
        res.status(500).json({ error: error.message });
    }
};

const getCategories = async (req, res) => {
    const categories = [
        'Gaming', 'Music', 'Education', 'Entertainment', 
        'Sports', 'Technology', 'Travel', 'Food', 'Fashion', 'Other'
    ];
    res.json(categories);
};

const getVideosByCategory = async (req, res) => {
    try {
        const { category } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        db.all(`
            SELECT 
                v.*, 
                u.username,
                COUNT(DISTINCT l.id) as likes,
                COUNT(DISTINCT c.id) as comment_count
            FROM videos v
            JOIN users u ON v.user_id = u.id
            LEFT JOIN likes l ON v.id = l.video_id AND l.type = 'like'
            LEFT JOIN comments c ON v.id = c.video_id
            WHERE v.category = ?
            GROUP BY v.id
            ORDER BY v.created_at DESC
            LIMIT ? OFFSET ?
        `, [category, limit, offset], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            
            db.get('SELECT COUNT(*) as count FROM videos WHERE category = ?',
                [category], (err, countResult) => {
                res.json({
                    videos: rows || [],
                    category,
                    pagination: {
                        page,
                        limit,
                        total: countResult ? countResult.count : 0,
                        pages: Math.ceil((countResult ? countResult.count : 0) / limit)
                    }
                });
            });
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = { getVideos, getVideoById, deleteVideo, getCategories, getVideosByCategory };
