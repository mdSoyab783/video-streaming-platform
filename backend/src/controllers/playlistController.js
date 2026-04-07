const { db } = require('../models/database');

const createPlaylist = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login to create playlists' });
        }
        
        const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your_super_secret_key_change_this');
        const userId = decoded.userId;
        const { name, description } = req.body;
        
        db.run('INSERT INTO playlists (user_id, name, description) VALUES (?, ?, ?)',
            [userId, name, description], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            
            res.json({
                success: true,
                playlist: { id: this.lastID, name, description, user_id: userId }
            });
        });
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

const getUserPlaylists = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login' });
        }
        
        const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your_super_secret_key_change_this');
        const userId = decoded.userId;
        
        db.all(`
            SELECT p.*, COUNT(pv.video_id) as video_count
            FROM playlists p
            LEFT JOIN playlist_videos pv ON p.id = pv.playlist_id
            WHERE p.user_id = ?
            GROUP BY p.id
            ORDER BY p.created_at DESC
        `, [userId], (err, playlists) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(playlists);
        });
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

const getPlaylist = async (req, res) => {
    try {
        const { id } = req.params;
        
        db.get('SELECT * FROM playlists WHERE id = ?', [id], (err, playlist) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
            
            db.all(`
                SELECT v.*, u.username, pv.position
                FROM playlist_videos pv
                JOIN videos v ON pv.video_id = v.id
                JOIN users u ON v.user_id = u.id
                WHERE pv.playlist_id = ?
                ORDER BY pv.position ASC, pv.added_at ASC
            `, [id], (err, videos) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ playlist, videos });
            });
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const addVideoToPlaylist = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login' });
        }
        
        const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your_super_secret_key_change_this');
        const userId = decoded.userId;
        const { id } = req.params;
        const { videoId } = req.body;
        
        // Check if playlist belongs to user
        db.get('SELECT * FROM playlists WHERE id = ? AND user_id = ?', [id, userId], (err, playlist) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!playlist) return res.status(403).json({ error: 'You don\'t own this playlist' });
            
            // Get max position
            db.get('SELECT MAX(position) as maxPos FROM playlist_videos WHERE playlist_id = ?',
                [id], (err, result) => {
                const position = (result.maxPos || 0) + 1;
                
                db.run('INSERT OR IGNORE INTO playlist_videos (playlist_id, video_id, position) VALUES (?, ?, ?)',
                    [id, videoId, position], function(err) {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ success: true, added: this.changes > 0 });
                });
            });
        });
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

const removeVideoFromPlaylist = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login' });
        }
        
        const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your_super_secret_key_change_this');
        const userId = decoded.userId;
        const { id, videoId } = req.params;
        
        db.get('SELECT * FROM playlists WHERE id = ? AND user_id = ?', [id, userId], (err, playlist) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!playlist) return res.status(403).json({ error: 'You don\'t own this playlist' });
            
            db.run('DELETE FROM playlist_videos WHERE playlist_id = ? AND video_id = ?',
                [id, videoId], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true });
            });
        });
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

const deletePlaylist = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Please login' });
        }
        
        const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your_super_secret_key_change_this');
        const userId = decoded.userId;
        const { id } = req.params;
        
        db.run('DELETE FROM playlists WHERE id = ? AND user_id = ?', [id, userId], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(403).json({ error: 'You don\'t own this playlist' });
            
            db.run('DELETE FROM playlist_videos WHERE playlist_id = ?', [id]);
            res.json({ success: true });
        });
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

module.exports = {
    createPlaylist,
    getUserPlaylists,
    getPlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    deletePlaylist
};
