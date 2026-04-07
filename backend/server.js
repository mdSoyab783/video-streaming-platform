const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const app = express();
const PORT = 3000;
const JWT_SECRET = 'your_super_secret_key_change_this';

// ========== AUTHENTICATION MIDDLEWARE ==========
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  
  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Invalid or expired token" });
    }
    req.user = user;
    next();
  });
};


// Setup database
const db = new sqlite3.Database(path.join(__dirname, 'videos.db'));

// Create all tables
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        avatar TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS videos (
        id TEXT PRIMARY KEY,
        user_id INTEGER,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT DEFAULT 'Other',
        filename TEXT NOT NULL,
        thumbnail TEXT,
        original_name TEXT NOT NULL,
        size INTEGER,
        views INTEGER DEFAULT 0,
        likes INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        video_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, video_id),
        FOREIGN KEY(user_id) REFERENCES users(id),
        FOREIGN KEY(video_id) REFERENCES videos(id)
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS playlists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS playlist_videos (
        playlist_id INTEGER,
        video_id TEXT,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(playlist_id, video_id),
        FOREIGN KEY(playlist_id) REFERENCES playlists(id),
        FOREIGN KEY(video_id) REFERENCES videos(id)
    )`);
    
    console.log('✅ Database tables ready');
});

// Create uploads folder
const uploadDir = path.join(__dirname, 'uploads');
const thumbnailsDir = path.join(__dirname, 'thumbnails');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(thumbnailsDir)) {
    fs.mkdirSync(thumbnailsDir, { recursive: true });
}

// Function to generate thumbnail
async function generateThumbnail(videoPath, videoId) {
    const thumbnailPath = path.join(thumbnailsDir, `${videoId}.jpg`);
    const command = `ffmpeg -i "${videoPath}" -ss 00:00:02 -vframes 1 -vf "scale=320:180" "${thumbnailPath}" -y`;
    
    try {
        await execPromise(command);
        console.log(`Thumbnail generated for ${videoId}`);
        return `/thumbnails/${videoId}.jpg`;
    } catch (error) {
        console.error('Thumbnail generation failed:', error);
        return null;
    }
}

// Configure multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + file.originalname;
        cb(null, uniqueName);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 500 * 1024 * 1024 }
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/css', express.static(path.join(__dirname, '../frontend/css')));
app.use('/thumbnails', express.static(thumbnailsDir));

// Helper function
const getLikeCount = (videoId, callback) => {
    db.get(`SELECT COUNT(*) as count FROM likes WHERE video_id = ?`, [videoId], (err, row) => {
        callback(err, row ? row.count : 0);
    });
};

// ============ AUTHENTICATION ROUTES ============

app.post('/api/register', async (req, res) => {
    const { username, email, password } = req.body;
    
    if (!username || !email || !password) {
        return res.status(400).json({ error: 'All fields required' });
    }
    
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        
        db.run(
            `INSERT INTO users (username, email, password) VALUES (?, ?, ?)`,
            [username, email, hashedPassword],
            function(err) {
                if (err) {
                    if (err.message.includes('UNIQUE')) {
                        return res.status(400).json({ error: 'Username or email already exists' });
                    }
                    return res.status(500).json({ error: err.message });
                }
                
                const token = jwt.sign({ userId: this.lastID, username }, JWT_SECRET);
                res.json({ success: true, token, user: { id: this.lastID, username, email } });
            }
        );
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    
    db.get(`SELECT * FROM users WHERE email = ?`, [email], async (err, user) => {
        if (err || !user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET);
        res.json({ success: true, token, user: { id: user.id, username: user.username, email: user.email } });
    });
});

const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

app.get('/api/me', verifyToken, (req, res) => {
    db.get(`SELECT id, username, email, created_at FROM users WHERE id = ?`, 
        [req.user.userId], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(user);
    });
});

// ============ VIDEO ROUTES ============

app.post('/api/upload', verifyToken, upload.single('video'), async (req, res) => {
    console.log('Upload request received');
    console.log('File:', req.file);
    console.log('Body:', req.body);
    console.log('User:', req.user);
    
    if (!req.file) {
        console.log('No file in request');
        return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const { title, description, category } = req.body;
    const videoId = Date.now().toString();
    const userId = req.user.userId;
    
    console.log(`Processing upload for user ${userId}: ${title}`);
    
    // Generate thumbnail
    const videoPath = req.file.path;
    const thumbnailUrl = await generateThumbnail(videoPath, videoId);
    
    db.run(
        `INSERT INTO videos (id, user_id, title, description, category, filename, thumbnail, original_name, size)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [videoId, userId, title || 'Untitled', description || '', category || 'Other', 
         req.file.filename, thumbnailUrl, req.file.originalname, req.file.size],
        (err) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({ error: 'Database error: ' + err.message });
            }
            
            console.log(`Video saved successfully: ${videoId}`);
            res.json({
                success: true,
                message: 'Video uploaded successfully',
                videoId: videoId
            });
        }
    );
});

app.get('/api/videos', (req, res) => {
    db.all(`
        SELECT v.*, u.username,
               (SELECT COUNT(*) FROM likes WHERE video_id = v.id) as like_count
        FROM videos v
        JOIN users u ON v.user_id = u.id
        ORDER BY v.created_at DESC
    `, (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ videos: rows || [] });
    });
});

app.get('/api/video/:id', (req, res) => {
    const { id } = req.params;
    const token = req.headers.authorization?.split(' ')[1];
    let userId = null;
    
    if (token) {
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            userId = decoded.userId;
        } catch(e) {}
    }
    
    db.get(`
        SELECT v.*, u.username,
               (SELECT COUNT(*) FROM likes WHERE video_id = v.id) as like_count
        FROM videos v
        JOIN users u ON v.user_id = u.id
        WHERE v.id = ?
    `, [id], (err, video) => {
        if (err || !video) {
            return res.status(404).json({ error: 'Video not found' });
        }
        
        // Increment views
        db.run('UPDATE videos SET views = views + 1 WHERE id = ?', [id]);
        
        if (userId) {
            db.get(`SELECT * FROM likes WHERE user_id = ? AND video_id = ?`, 
                [userId, id], (err, like) => {
                video.userLiked = !!like;
                res.json(video);
            });
        } else {
            video.userLiked = false;
            res.json(video);
        }
    });
});

app.post('/api/like/:videoId', verifyToken, (req, res) => {
    const { videoId } = req.params;
    const userId = req.user.userId;
    
    db.get(`SELECT * FROM likes WHERE user_id = ? AND video_id = ?`, 
        [userId, videoId], (err, like) => {
        if (err) return res.status(500).json({ error: err.message });
        
        if (like) {
            db.run(`DELETE FROM likes WHERE user_id = ? AND video_id = ?`, 
                [userId, videoId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                db.run(`UPDATE videos SET likes = likes - 1 WHERE id = ?`, [videoId]);
                
                getLikeCount(videoId, (err, count) => {
                    res.json({ liked: false, likeCount: count });
                });
            });
        } else {
            db.run(`INSERT INTO likes (user_id, video_id) VALUES (?, ?)`, 
                [userId, videoId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                db.run(`UPDATE videos SET likes = likes + 1 WHERE id = ?`, [videoId]);
                
                getLikeCount(videoId, (err, count) => {
                    res.json({ liked: true, likeCount: count });
                });
            });
        }
    });
});

// Stream video
app.get('/api/stream/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(uploadDir, filename);
    
    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }
    
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;
    
    if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunksize = (end - start) + 1;
        const file = fs.createReadStream(filePath, { start, end });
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
        };
        res.writeHead(200, head);
        fs.createReadStream(filePath).pipe(res);
    }
});

app.listen(PORT, () => {
    console.log(`\n✅ Server running on http://localhost:${PORT}`);
    console.log(`📤 Upload: http://localhost:${PORT}/upload.html`);
    console.log(`🎬 Watch: http://localhost:${PORT}\n`);
});

// ========== USER AUTHENTICATION ENDPOINTS ==========

// User Registration Endpoint
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  // Validate input
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  
  try {
    // Check if user already exists
    const checkUser = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE email = ? OR username = ?', [email, username], (err, row) => {
        if (err) reject(err);
        resolve(row);
      });
    });
    
    if (checkUser) {
      return res.status(400).json({ error: 'User already exists with this email or username' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Insert new user
    const result = await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (username, email, password, created_at) VALUES (?, ?, ?, ?)',
        [username, email, hashedPassword, new Date().toISOString()],
        function(err) {
          if (err) reject(err);
          resolve(this);
        }
      );
    });
    
    // Generate JWT token
    const token = jwt.sign(
      { id: result.lastID, username: username, email: email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      message: 'User registered successfully',
      token: token,
      user: {
        id: result.lastID,
        username: username,
        email: email
      }
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// User Login Endpoint
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  
  try {
    // Find user by email
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
        if (err) reject(err);
        resolve(row);
      });
    });
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    // Check password
    const validPassword = await bcrypt.compare(password, user.password);
    
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      message: 'Login successful',
      token: token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email
      }
    });
    
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// ========== SUBSCRIBER SYSTEM ENDPOINTS ==========

// Subscribe to a channel
app.post('/api/subscribe/:channelId', authenticateToken, async (req, res) => {
  const subscriberId = req.user.id;
  const channelId = parseInt(req.params.channelId);
  
  if (subscriberId === channelId) {
    return res.status(400).json({ error: 'You cannot subscribe to your own channel' });
  }
  
  try {
    // Check if already subscribed
    const existing = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM subscribers WHERE subscriber_id = ? AND channel_id = ?',
        [subscriberId, channelId],
        (err, row) => {
          if (err) reject(err);
          resolve(row);
        }
      );
    });
    
    if (existing) {
      return res.status(400).json({ error: 'Already subscribed to this channel' });
    }
    
    // Add subscription
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO subscribers (subscriber_id, channel_id) VALUES (?, ?)',
        [subscriberId, channelId],
        function(err) {
          if (err) reject(err);
          resolve(this);
        }
      );
    });
    
    res.json({ message: 'Subscribed successfully' });
    
  } catch (error) {
    console.error('Subscribe error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Unsubscribe from a channel
app.delete('/api/subscribe/:channelId', authenticateToken, async (req, res) => {
  const subscriberId = req.user.id;
  const channelId = parseInt(req.params.channelId);
  
  try {
    await new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM subscribers WHERE subscriber_id = ? AND channel_id = ?',
        [subscriberId, channelId],
        function(err) {
          if (err) reject(err);
          resolve(this);
        }
      );
    });
    
    res.json({ message: 'Unsubscribed successfully' });
    
  } catch (error) {
    console.error('Unsubscribe error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get subscriber count for a channel
app.get('/api/subscribers/count/:channelId', async (req, res) => {
  const channelId = req.params.channelId;
  
  try {
    const result = await new Promise((resolve, reject) => {
      db.get(
        'SELECT COUNT(*) as count FROM subscribers WHERE channel_id = ?',
        [channelId],
        (err, row) => {
          if (err) reject(err);
          resolve(row);
        }
      );
    });
    
    res.json({ count: result.count });
    
  } catch (error) {
    console.error('Get subscriber count error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Check if user is subscribed to a channel
app.get('/api/subscribers/check/:channelId', authenticateToken, async (req, res) => {
  const subscriberId = req.user.id;
  const channelId = req.params.channelId;
  
  try {
    const result = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM subscribers WHERE subscriber_id = ? AND channel_id = ?',
        [subscriberId, channelId],
        (err, row) => {
          if (err) reject(err);
          resolve(row);
        }
      );
    });
    
    res.json({ isSubscribed: !!result });
    
  } catch (error) {
    console.error('Check subscription error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user's subscriptions (who they are subscribed to)
app.get('/api/subscriptions', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  
  try {
    const subscriptions = await new Promise((resolve, reject) => {
      db.all(
        `SELECT u.id, u.username, u.email, u.avatar, s.created_at 
         FROM subscribers s 
         JOIN users u ON s.channel_id = u.id 
         WHERE s.subscriber_id = ? 
         ORDER BY s.created_at DESC`,
        [userId],
        (err, rows) => {
          if (err) reject(err);
          resolve(rows);
        }
      );
    });
    
    res.json(subscriptions);
    
  } catch (error) {
    console.error('Get subscriptions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get channel's subscribers (who subscribed to them)
app.get('/api/subscribers/:channelId', async (req, res) => {
  const channelId = req.params.channelId;
  
  try {
    const subscribers = await new Promise((resolve, reject) => {
      db.all(
        `SELECT u.id, u.username, u.email, u.avatar, s.created_at 
         FROM subscribers s 
         JOIN users u ON s.subscriber_id = u.id 
         WHERE s.channel_id = ? 
         ORDER BY s.created_at DESC`,
        [channelId],
        (err, rows) => {
          if (err) reject(err);
          resolve(rows);
        }
      );
    });
    
    res.json(subscribers);
    
  } catch (error) {
    console.error('Get subscribers error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ========== SUBSCRIBER SYSTEM ENDPOINTS ==========

// Subscribe to a channel
app.post('/api/subscribe/:channelId', authenticateToken, async (req, res) => {
  const subscriberId = req.user.id;
  const channelId = parseInt(req.params.channelId);
  
  if (subscriberId === channelId) {
    return res.status(400).json({ error: 'You cannot subscribe to your own channel' });
  }
  
  try {
    // Check if already subscribed
    const existing = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM subscribers WHERE subscriber_id = ? AND channel_id = ?',
        [subscriberId, channelId],
        (err, row) => {
          if (err) reject(err);
          resolve(row);
        }
      );
    });
    
    if (existing) {
      return res.status(400).json({ error: 'Already subscribed to this channel' });
    }
    
    // Add subscription
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO subscribers (subscriber_id, channel_id) VALUES (?, ?)',
        [subscriberId, channelId],
        function(err) {
          if (err) reject(err);
          resolve(this);
        }
      );
    });
    
    res.json({ message: 'Subscribed successfully' });
    
  } catch (error) {
    console.error('Subscribe error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Unsubscribe from a channel
app.delete('/api/subscribe/:channelId', authenticateToken, async (req, res) => {
  const subscriberId = req.user.id;
  const channelId = parseInt(req.params.channelId);
  
  try {
    await new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM subscribers WHERE subscriber_id = ? AND channel_id = ?',
        [subscriberId, channelId],
        function(err) {
          if (err) reject(err);
          resolve(this);
        }
      );
    });
    
    res.json({ message: 'Unsubscribed successfully' });
    
  } catch (error) {
    console.error('Unsubscribe error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get subscriber count for a channel
app.get('/api/subscribers/count/:channelId', async (req, res) => {
  const channelId = req.params.channelId;
  
  try {
    const result = await new Promise((resolve, reject) => {
      db.get(
        'SELECT COUNT(*) as count FROM subscribers WHERE channel_id = ?',
        [channelId],
        (err, row) => {
          if (err) reject(err);
          resolve(row);
        }
      );
    });
    
    res.json({ count: result.count });
    
  } catch (error) {
    console.error('Get subscriber count error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Check if user is subscribed to a channel
app.get('/api/subscribers/check/:channelId', authenticateToken, async (req, res) => {
  const subscriberId = req.user.id;
  const channelId = req.params.channelId;
  
  try {
    const result = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM subscribers WHERE subscriber_id = ? AND channel_id = ?',
        [subscriberId, channelId],
        (err, row) => {
          if (err) reject(err);
          resolve(row);
        }
      );
    });
    
    res.json({ isSubscribed: !!result });
    
  } catch (error) {
    console.error('Check subscription error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user's subscriptions (who they are subscribed to)
app.get('/api/subscriptions', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  
  try {
    const subscriptions = await new Promise((resolve, reject) => {
      db.all(
        `SELECT u.id, u.username, u.email, u.avatar, s.created_at 
         FROM subscribers s 
         JOIN users u ON s.channel_id = u.id 
         WHERE s.subscriber_id = ? 
         ORDER BY s.created_at DESC`,
        [userId],
        (err, rows) => {
          if (err) reject(err);
          resolve(rows);
        }
      );
    });
    
    res.json(subscriptions);
    
  } catch (error) {
    console.error('Get subscriptions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get channel's subscribers (who subscribed to them)
app.get('/api/subscribers/:channelId', async (req, res) => {
  const channelId = req.params.channelId;
  
  try {
    const subscribers = await new Promise((resolve, reject) => {
      db.all(
        `SELECT u.id, u.username, u.email, u.avatar, s.created_at 
         FROM subscribers s 
         JOIN users u ON s.subscriber_id = u.id 
         WHERE s.channel_id = ? 
         ORDER BY s.created_at DESC`,
        [channelId],
        (err, rows) => {
          if (err) reject(err);
          resolve(rows);
        }
      );
    });
    
    res.json(subscribers);
    
  } catch (error) {
    console.error('Get subscribers error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ========== USER PROFILE ENDPOINTS ==========

// Get user profile
app.get('/api/user/:id', authenticateToken, async (req, res) => {
  const userId = req.params.id === 'me' ? req.user.id : req.params.id;
  
  try {
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT id, username, email, avatar, created_at FROM users WHERE id = ?',
        [userId], (err, row) => {
          if (err) reject(err);
          resolve(row);
        });
    });
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's videos
app.get('/api/user/:id/videos', async (req, res) => {
  const userId = req.params.id;
  
  try {
    const videos = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM videos WHERE user_id = ? ORDER BY created_at DESC',
        [userId], (err, rows) => {
          if (err) reject(err);
          resolve(rows);
        });
    });
    
    res.json(videos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== PROFILE PICTURE UPLOAD ==========


// Configure multer for profile pictures
const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './profile-pictures';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `profile_${req.user.id}_${Date.now()}${ext}`;
    cb(null, filename);
  }
});

const uploadProfile = multer({
  storage: profileStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
    }
  }
});

// Upload profile picture
app.post('/api/upload-profile-picture', authenticateToken, uploadProfile.single('profilePicture'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    // Get old profile picture to delete it
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT avatar FROM users WHERE id = ?', [req.user.id], (err, row) => {
        if (err) reject(err);
        resolve(row);
      });
    });
    
    // Delete old profile picture if exists
    if (user && user.avatar && user.avatar !== 'default.jpg') {
      const oldPath = path.join(__dirname, 'profile-pictures', user.avatar);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    
    // Update database with new profile picture
    await new Promise((resolve, reject) => {
      db.run('UPDATE users SET avatar = ? WHERE id = ?', 
        [req.file.filename, req.user.id], 
        (err) => {
          if (err) reject(err);
          resolve();
        });
    });
    
    res.json({ 
      message: 'Profile picture uploaded successfully',
      avatar: req.file.filename,
      url: `http://localhost:3000/profile-pictures/${req.file.filename}`
    });
    
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload profile picture' });
  }
});

// Serve profile pictures
app.use('/profile-pictures', express.static(path.join(__dirname, 'profile-pictures')));

// Get user profile with avatar
app.get('/api/user/:id', async (req, res) => {
  const userId = req.params.id === 'me' && req.user ? req.user.id : req.params.id;
  
  try {
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT id, username, email, avatar, bio, created_at FROM users WHERE id = ?',
        [userId], (err, row) => {
          if (err) reject(err);
          resolve(row);
        });
    });
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Add full avatar URL
    if (user.avatar) {
      user.avatarUrl = `http://localhost:3000/profile-pictures/${user.avatar}`;
    } else {
      user.avatarUrl = null;
    }
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update user bio
app.put('/api/user/bio', authenticateToken, async (req, res) => {
  const { bio } = req.body;
  
  try {
    await new Promise((resolve, reject) => {
      db.run('UPDATE users SET bio = ? WHERE id = ?', 
        [bio, req.user.id], 
        (err) => {
          if (err) reject(err);
          resolve();
        });
    });
    
    res.json({ message: 'Bio updated successfully', bio });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove profile picture
app.delete('/api/remove-profile-picture', authenticateToken, async (req, res) => {
  try {
    // Get current avatar
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT avatar FROM users WHERE id = ?', [req.user.id], (err, row) => {
        if (err) reject(err);
        resolve(row);
      });
    });
    
    // Delete file if exists
    if (user && user.avatar && user.avatar !== 'default.jpg') {
      const oldPath = path.join(__dirname, 'profile-pictures', user.avatar);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    
    // Set default avatar
    await new Promise((resolve, reject) => {
      db.run('UPDATE users SET avatar = NULL WHERE id = ?', [req.user.id], (err) => {
        if (err) reject(err);
        resolve();
      });
    });
    
    res.json({ message: 'Profile picture removed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
