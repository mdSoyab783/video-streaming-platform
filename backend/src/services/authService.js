const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { db } = require('../models/database');

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_change_this_in_production';
const SALT_ROUNDS = 10;

// Register new user
const registerUser = async (username, email, password) => {
    return new Promise(async (resolve, reject) => {
        try {
            // Check if user exists
            db.get('SELECT * FROM users WHERE username = ? OR email = ?', 
                [username, email], async (err, existingUser) => {
                if (err) {
                    return reject(err);
                }
                
                if (existingUser) {
                    return reject(new Error('Username or email already exists'));
                }
                
                // Hash password
                const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
                
                // Create user
                db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                    [username, email, hashedPassword], function(err) {
                    if (err) {
                        return reject(err);
                    }
                    
                    const userId = this.lastID;
                    
                    // Generate token
                    const token = jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '7d' });
                    
                    resolve({ 
                        token, 
                        user: { id: userId, username, email } 
                    });
                });
            });
        } catch (error) {
            reject(error);
        }
    });
};

// Login user
const loginUser = async (email, password) => {
    return new Promise((resolve, reject) => {
        // Find user
        db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
            if (err) {
                return reject(err);
            }
            
            if (!user) {
                return reject(new Error('Invalid credentials'));
            }
            
            try {
                // Check password
                const validPassword = await bcrypt.compare(password, user.password);
                if (!validPassword) {
                    return reject(new Error('Invalid credentials'));
                }
                
                // Generate token
                const token = jwt.sign(
                    { userId: user.id, username: user.username }, 
                    JWT_SECRET, 
                    { expiresIn: '7d' }
                );
                
                resolve({ 
                    token, 
                    user: { id: user.id, username: user.username, email: user.email } 
                });
            } catch (error) {
                reject(error);
            }
        });
    });
};

// Verify token middleware
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid token.' });
    }
};

module.exports = { registerUser, loginUser, verifyToken };
