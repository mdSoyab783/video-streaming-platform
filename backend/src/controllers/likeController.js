const { db } = require('../models/database');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_change_this_in_production';

const toggleLike = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login to like videos' });
        }
        
        const decoded = jwt.verify(token, JWT_SECRET);
        const userId = decoded.userId;
        const { videoId, type } = req.body;
        
        if (!videoId || !type) {
            return res.status(400).json({ error: 'Missing videoId or type' });
        }
        
        // Check if user already liked/disliked
        db.get('SELECT * FROM likes WHERE user_id = ? AND video_id = ?', 
            [userId, videoId], (err, existing) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            if (existing) {
                if (existing.type === type) {
                    // Remove like/dislike (toggle off)
                    db.run('DELETE FROM likes WHERE user_id = ? AND video_id = ?',
                        [userId, videoId], (err) => {
                        if (err) return res.status(500).json({ error: err.message });
                        res.json({ success: true, action: 'removed', type });
                    });
                } else {
                    // Change from like to dislike or vice versa
                    db.run('UPDATE likes SET type = ? WHERE user_id = ? AND video_id = ?',
                        [type, userId, videoId], (err) => {
                        if (err) return res.status(500).json({ error: err.message });
                        res.json({ success: true, action: 'changed', type });
                    });
                }
            } else {
                // Add new like/dislike
                db.run('INSERT INTO likes (user_id, video_id, type) VALUES (?, ?, ?)',
                    [userId, videoId, type], (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ success: true, action: 'added', type });
                });
            }
        });
    } catch (error) {
        console.error('Like error:', error);
        res.status(401).json({ error: 'Invalid token' });
    }
};

const getLikesCount = async (req, res) => {
    try {
        const { videoId } = req.params;
        
        db.get('SELECT COUNT(*) as likes FROM likes WHERE video_id = ? AND type = "like"',
            [videoId], (err, likesResult) => {
            if (err) return res.status(500).json({ error: err.message });
            
            db.get('SELECT COUNT(*) as dislikes FROM likes WHERE video_id = ? AND type = "dislike"',
                [videoId], (err, dislikesResult) => {
                if (err) return res.status(500).json({ error: err.message });
                
                res.json({
                    likes: likesResult ? likesResult.likes : 0,
                    dislikes: dislikesResult ? dislikesResult.dislikes : 0
                });
            });
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getUserLikeStatus = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.json({ liked: false, disliked: false });
        }
        
        const decoded = jwt.verify(token, JWT_SECRET);
        const userId = decoded.userId;
        const { videoId } = req.params;
        
        db.get('SELECT type FROM likes WHERE user_id = ? AND video_id = ?',
            [userId, videoId], (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            
            res.json({
                liked: result?.type === 'like',
                disliked: result?.type === 'dislike'
            });
        });
    } catch (error) {
        res.json({ liked: false, disliked: false });
    }
};

module.exports = { toggleLike, getLikesCount, getUserLikeStatus };
