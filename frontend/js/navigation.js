// Update user avatar click to go to profile
document.addEventListener('DOMContentLoaded', () => {
  const userAvatar = document.getElementById('user-avatar');
  if (userAvatar) {
    userAvatar.addEventListener('click', () => {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      if (user) {
        window.location.href = `profile.html?id=${user.id}`;
      } else {
        window.location.href = 'auth.html';
      }
    });
  }
});
