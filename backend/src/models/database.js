const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../../video.db');
const db = new sqlite3.Database(dbPath);

const initDB = async () => {
    const createTablesQuery = `
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username VARCHAR(50) UNIQUE NOT NULL,
            email VARCHAR(100) UNIQUE NOT NULL,
            password VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS videos (
            id VARCHAR(36) PRIMARY KEY,
            user_id INTEGER DEFAULT 1,
            title VARCHAR(200) NOT NULL,
            description TEXT,
            file_path VARCHAR(500) NOT NULL,
            file_size BIGINT,
            duration INTEGER DEFAULT 0,
            views INTEGER DEFAULT 0,
            category VARCHAR(50) DEFAULT 'Other',
            tags TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        
        CREATE TABLE IF NOT EXISTS likes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            video_id VARCHAR(36),
            type VARCHAR(10),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(video_id) REFERENCES videos(id)
        );
        
        CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            video_id VARCHAR(36),
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(video_id) REFERENCES videos(id)
        );
        
        CREATE TABLE IF NOT EXISTS playlists (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name VARCHAR(100) NOT NULL,
            description TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        
        CREATE TABLE IF NOT EXISTS playlist_videos (
            playlist_id INTEGER,
            video_id VARCHAR(36),
            position INTEGER,
            added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(playlist_id) REFERENCES playlists(id),
            FOREIGN KEY(video_id) REFERENCES videos(id)
        );
    `;

    return new Promise((resolve, reject) => {
        db.exec(createTablesQuery, (error) => {
            if (error) {
                console.error('Database error:', error);
                reject(error);
            } else {
                // Insert demo user if not exists
                db.run(`INSERT OR IGNORE INTO users (id, username, email) VALUES (1, 'demo_user', 'demo@example.com')`);
                console.log('✅ Database tables ready');
                resolve(db);
            }
        });
    });
};

module.exports = initDB;
module.exports.db = db;
