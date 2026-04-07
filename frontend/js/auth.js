// auth.js - Authentication Logic

// Create animated bubbles
function createBubbles() {
    const bubblesContainer = document.getElementById('bubbles');
    if (!bubblesContainer) return;
    for (let i = 0; i < 30; i++) {
        const bubble = document.createElement('div');
        bubble.classList.add('bubble');
        const size = Math.random() * 100 + 20;
        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;
        bubble.style.left = `${Math.random() * 100}%`;
        bubble.style.top = `${Math.random() * 100}%`;
        bubble.style.animationDelay = `${Math.random() * 20}s`;
        bubble.style.animationDuration = `${Math.random() * 10 + 15}s`;
        bubblesContainer.appendChild(bubble);
    }
}

// Switch between login and register tabs
function switchTab(tab) {
    const loginTab = document.querySelector('.tab:first-child');
    const registerTab = document.querySelector('.tab:last-child');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (tab === 'login') {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
    } else {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    }
}

// Password strength checker
function checkPasswordStrength(password) {
    let strength = 0;
    const strengthBar = document.getElementById('strengthBar');
    const strengthText = document.getElementById('strengthText');
    
    if (!strengthBar) return;
    
    if (password.length >= 6) strength++;
    if (password.length >= 10) strength++;
    if (password.match(/[a-z]/) && password.match(/[A-Z]/)) strength++;
    if (password.match(/[0-9]/)) strength++;
    if (password.match(/[^a-zA-Z0-9]/)) strength++;
    
    const percentage = (strength / 5) * 100;
    strengthBar.style.width = `${percentage}%`;
    
    if (strength <= 2) {
        strengthBar.style.background = '#ff4444';
        if (strengthText) strengthText.textContent = 'Weak password';
    } else if (strength <= 3) {
        strengthBar.style.background = '#ffa500';
        if (strengthText) strengthText.textContent = 'Medium password';
    } else if (strength <= 4) {
        strengthBar.style.background = '#00cc66';
        if (strengthText) strengthText.textContent = 'Strong password';
    } else {
        strengthBar.style.background = '#0066ff';
        if (strengthText) strengthText.textContent = 'Very strong password!';
    }
}

// Show message
function showMessage(elementId, message, type) {
    const messageDiv = document.getElementById(elementId);
    if (!messageDiv) return;
    messageDiv.innerHTML = `<div class="message ${type}">${message}</div>`;
    setTimeout(() => {
        messageDiv.innerHTML = '';
    }, 5000);
}

// Handle login
async function handleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const submitBtn = event.target.querySelector('.btn');
    const originalText = submitBtn.innerHTML;
    
    // Show loading state
    submitBtn.innerHTML = '<div class="loading-spinner"></div> Signing in...';
    submitBtn.disabled = true;
    
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.user.username);
            localStorage.setItem('userEmail', data.user.email);
            
            showWelcomeAnimation(data.user.username);
            
            setTimeout(() => {
                window.location.href = '/';
            }, 2000);
        } else {
            showMessage('loginMessage', data.error || 'Login failed', 'error');
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
        }
    } catch (error) {
        console.error('Login error:', error);
        showMessage('loginMessage', 'Network error. Please try again.', 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Handle register
async function handleRegister(event) {
    event.preventDefault();
    
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;
    const submitBtn = event.target.querySelector('.btn');
    const originalText = submitBtn.innerHTML;
    
    // Validate passwords match
    if (password !== confirmPassword) {
        showMessage('registerMessage', 'Passwords do not match!', 'error');
        return;
    }
    
    // Validate password strength
    if (password.length < 6) {
        showMessage('registerMessage', 'Password must be at least 6 characters long!', 'error');
        return;
    }
    
    // Show loading state
    submitBtn.innerHTML = '<div class="loading-spinner"></div> Creating account...';
    submitBtn.disabled = true;
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('registerMessage', 'Account created successfully! Redirecting to login...', 'success');
            
            setTimeout(() => {
                switchTab('login');
                document.getElementById('loginEmail').value = email;
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
                showMessage('loginMessage', 'Account created! Please login.', 'success');
            }, 2000);
        } else {
            showMessage('registerMessage', data.error || 'Registration failed', 'error');
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
        }
    } catch (error) {
        console.error('Register error:', error);
        showMessage('registerMessage', 'Network error. Please try again.', 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Social login demo
function socialLogin(provider) {
    showMessage('loginMessage', `${provider} login coming soon!`, 'success');
}

// Show welcome animation
function showWelcomeAnimation(username) {
    const animation = document.createElement('div');
    animation.className = 'welcome-animation';
    animation.innerHTML = `
        <div style="font-size: 50px; margin-bottom: 20px;">🎉</div>
        <div style="font-size: 24px; margin-bottom: 10px;">Welcome back, ${username}!</div>
        <div style="font-size: 14px; color: #ccc;">Redirecting to dashboard...</div>
    `;
    document.body.appendChild(animation);
    
    setTimeout(() => {
        animation.remove();
    }, 2000);
}

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
    createBubbles();
    
    // Check if user is already logged in
    const token = localStorage.getItem('token');
    if (token && window.location.pathname.includes('auth.html')) {
        window.location.href = '/';
    }
});
