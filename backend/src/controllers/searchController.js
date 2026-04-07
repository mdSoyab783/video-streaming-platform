const { db } = require('../models/database');

const searchVideos = async (req, res) => {
    try {
        const { q } = req.query; // q = search query
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        
        if (!q || q.trim() === '') {
            return res.json({ videos: [], pagination: { total: 0 } });
        }
        
        const searchTerm = `%${q}%`;
        
        db.all(`
            SELECT v.*, u.username 
            FROM videos v
            JOIN users u ON v.user_id = u.id
            WHERE v.title LIKE ? OR v.description LIKE ?
            ORDER BY v.created_at DESC
            LIMIT ? OFFSET ?
        `, [searchTerm, searchTerm, limit, offset], (err, rows) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            db.get(`
                SELECT COUNT(*) as count 
                FROM videos v
                WHERE v.title LIKE ? OR v.description LIKE ?
            `, [searchTerm, searchTerm], (err, countResult) => {
                const total = countResult ? countResult.count : 0;
                res.json({
                    videos: rows,
                    pagination: {
                        page,
                        limit,
                        total,
                        pages: Math.ceil(total / limit),
                        searchTerm: q
                    }
                });
            });
        });
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ error: error.message });
    }
};

module.exports = { searchVideos };
