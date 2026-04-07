// Fix channel/profile click
document.addEventListener('DOMContentLoaded', function() {
    // Find the user avatar element
    const userAvatar = document.getElementById('user-avatar');
    
    if (userAvatar) {
        // Remove any existing click handlers
        const newAvatar = userAvatar.cloneNode(true);
        userAvatar.parentNode.replaceChild(newAvatar, userAvatar);
        
        // Add click handler
        newAvatar.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            // Get user from localStorage
            const userStr = localStorage.getItem('user');
            const token = localStorage.getItem('token');
            
            if (token && userStr) {
                try {
                    const user = JSON.parse(userStr);
                    if (user && user.id) {
                        window.location.href = `profile.html?id=${user.id}`;
                    } else {
                        window.location.href = 'auth.html';
                    }
                } catch(e) {
                    window.location.href = 'auth.html';
                }
            } else {
                window.location.href = 'auth.html';
            }
        });
        
        // Change cursor to pointer
        newAvatar.style.cursor = 'pointer';
    }
});
