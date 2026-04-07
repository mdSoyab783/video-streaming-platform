const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import upload controller
const { handleUpload } = require('./controllers/uploadController');

// API ROUTES - MUST come before static files
app.post('/api/upload', handleUpload);

app.get('/api/test', (req, res) => {
    res.json({ message: 'API is working!' });
});

// Serve static files from frontend
app.use(express.static(path.join(__dirname, '../../frontend')));

// Database and other routes
const initDB = require('./models/database');

async function startServer() {
    try {
        await initDB();
        console.log('✅ Database initialized');
        app.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('❌ Startup error:', error);
    }
}

startServer();
