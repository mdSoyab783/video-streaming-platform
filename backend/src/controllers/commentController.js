const { db } = require('../models/database');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_change_this_in_production';

const addComment = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login to comment' });
        }
        
        const decoded = jwt.verify(token, JWT_SECRET);
        const userId = decoded.userId;
        const { videoId, content } = req.body;
        
        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Comment cannot be empty' });
        }
        
        db.run('INSERT INTO comments (user_id, video_id, content) VALUES (?, ?, ?)',
            [userId, videoId, content], function(err) {
            if (err) {
                console.error('Comment error:', err);
                return res.status(500).json({ error: err.message });
            }
            
            // Get the comment with user info
            db.get(`
                SELECT c.*, u.username 
                FROM comments c
                JOIN users u ON c.user_id = u.id
                WHERE c.id = ?
            `, [this.lastID], (err, comment) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, comment });
            });
        });
    } catch (error) {
        console.error('Add comment error:', error);
        res.status(401).json({ error: 'Invalid token' });
    }
};

const getComments = async (req, res) => {
    try {
        const { videoId } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        db.all(`
            SELECT c.*, u.username 
            FROM comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.video_id = ?
            ORDER BY c.created_at DESC
            LIMIT ? OFFSET ?
        `, [videoId, limit, offset], (err, comments) => {
            if (err) return res.status(500).json({ error: err.message });
            
            db.get('SELECT COUNT(*) as total FROM comments WHERE video_id = ?',
                [videoId], (err, countResult) => {
                res.json({
                    comments: comments || [],
                    total: countResult ? countResult.total : 0,
                    page,
                    totalPages: Math.ceil((countResult ? countResult.total : 0) / limit)
                });
            });
        });
    } catch (error) {
        console.error('Get comments error:', error);
        res.status(500).json({ error: error.message });
    }
};

const deleteComment = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login' });
        }
        
        const decoded = jwt.verify(token, JWT_SECRET);
        const userId = decoded.userId;
        const { id } = req.params;
        
        // Check if user owns the comment
        db.get('SELECT user_id FROM comments WHERE id = ?', [id], (err, comment) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!comment) return res.status(404).json({ error: 'Comment not found' });
            if (comment.user_id !== userId) {
                return res.status(403).json({ error: 'You can only delete your own comments' });
            }
            
            db.run('DELETE FROM comments WHERE id = ?', [id], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true });
            });
        });
    } catch (error) {
        console.error('Delete comment error:', error);
        res.status(401).json({ error: 'Invalid token' });
    }
};

module.exports = { addComment, getComments, deleteComment };
