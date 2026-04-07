const { registerUser, loginUser } = require('../services/authService');
const { body, validationResult } = require('express-validator');

// Validation rules
const validateRegister = [
    body('username').isLength({ min: 3 }).trim().escape(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 })
];

const validateLogin = [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
];

// Register endpoint
const register = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    
    try {
        const { username, email, password } = req.body;
        const result = await registerUser(username, email, password);
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Login endpoint
const login = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    
    try {
        const { email, password } = req.body;
        const result = await loginUser(email, password);
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(401).json({ error: error.message });
    }
};

module.exports = { register, login, validateRegister, validateLogin };
