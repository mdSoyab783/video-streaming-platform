// Profile Picture Management
class ProfilePictureManager {
  constructor() {
    this.modal = null;
    this.createModal();
  }
  
  createModal() {
    // Create modal HTML
    const modalHTML = `
      <div id="profile-modal" class="profile-modal" style="display: none;">
        <div class="profile-modal-content">
          <div class="profile-modal-header">
            <h3>Update Profile Picture</h3>
            <button class="profile-modal-close" onclick="closeProfileModal()">&times;</button>
          </div>
          <div class="profile-modal-body">
            <div class="current-avatar" id="current-avatar">
              <img id="current-profile-img" src="" alt="Current profile picture">
            </div>
            <div class="upload-options">
              <label for="profile-upload-input" class="upload-btn">
                <i class="fas fa-upload"></i> Upload Photo
              </label>
              <input type="file" id="profile-upload-input" accept="image/*" style="display: none;">
              <button class="remove-photo-btn" id="remove-photo-btn">
                <i class="fas fa-trash"></i> Remove
              </button>
            </div>
            <div class="preview-container" id="preview-container" style="display: none;">
              <h4>Preview</h4>
              <div class="image-preview">
                <img id="image-preview" src="" alt="Preview">
              </div>
              <button class="save-photo-btn" id="save-photo-btn">
                <i class="fas fa-check"></i> Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    this.modal = document.getElementById('profile-modal');
    this.attachEventListeners();
  }
  
  attachEventListeners() {
    document.getElementById('profile-upload-input').addEventListener('change', (e) => {
      this.previewImage(e.target.files[0]);
    });
    
    document.getElementById('save-photo-btn').addEventListener('click', () => {
      this.uploadProfilePicture();
    });
    
    document.getElementById('remove-photo-btn').addEventListener('click', () => {
      this.removeProfilePicture();
    });
  }
  
  previewImage(file) {
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        document.getElementById('image-preview').src = e.target.result;
        document.getElementById('preview-container').style.display = 'block';
        document.querySelector('.upload-options').style.display = 'none';
      };
      reader.readAsDataURL(file);
      this.selectedFile = file;
    }
  }
  
  async uploadProfilePicture() {
    if (!this.selectedFile) return;
    
    const formData = new FormData();
    formData.append('profilePicture', this.selectedFile);
    
    try {
      const response = await fetch('http://localhost:3000/api/upload-profile-picture', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });
      
      const data = await response.json();
      
      if (response.ok) {
        this.showMessage('Profile picture updated successfully!', 'success');
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        this.showMessage(data.error || 'Upload failed', 'error');
      }
    } catch (error) {
      console.error('Upload error:', error);
      this.showMessage('Network error', 'error');
    }
  }
  
  async removeProfilePicture() {
    if (!confirm('Are you sure you want to remove your profile picture?')) return;
    
    try {
      const response = await fetch('http://localhost:3000/api/remove-profile-picture', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        this.showMessage('Profile picture removed', 'success');
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch (error) {
      this.showMessage('Error removing picture', 'error');
    }
  }
  
  showMessage(message, type) {
    const toast = document.createElement('div');
    toast.className = `toast-message ${type}`;
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      padding: 12px 20px;
      background: ${type === 'error' ? '#dc2626' : '#10b981'};
      color: white;
      border-radius: 8px;
      z-index: 10001;
      animation: slideIn 0.3s ease;
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
  
  openModal(currentAvatarUrl) {
    const img = document.getElementById('current-profile-img');
    if (currentAvatarUrl) {
      img.src = currentAvatarUrl;
    } else {
      img.src = 'https://via.placeholder.com/150?text=No+Image';
    }
    this.modal.style.display = 'flex';
    this.selectedFile = null;
    document.getElementById('preview-container').style.display = 'none';
    document.querySelector('.upload-options').style.display = 'flex';
  }
}

function closeProfileModal() {
  const modal = document.getElementById('profile-modal');
  if (modal) modal.style.display = 'none';
}

// Add modal styles
const modalStyles = document.createElement('style');
modalStyles.textContent = `
  .profile-modal {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    animation: fadeIn 0.3s ease;
  }
  
  .profile-modal-content {
    background: #1f1f1f;
    border-radius: 16px;
    width: 90%;
    max-width: 500px;
    max-height: 90vh;
    overflow-y: auto;
    animation: slideUp 0.3s ease;
  }
  
  .profile-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px;
    border-bottom: 1px solid #303030;
  }
  
  .profile-modal-header h3 {
    margin: 0;
    color: white;
  }
  
  .profile-modal-close {
    background: none;
    border: none;
    color: #aaa;
    font-size: 28px;
    cursor: pointer;
    transition: color 0.3s;
  }
  
  .profile-modal-close:hover {
    color: white;
  }
  
  .profile-modal-body {
    padding: 20px;
  }
  
  .current-avatar {
    text-align: center;
    margin-bottom: 20px;
  }
  
  .current-avatar img {
    width: 150px;
    height: 150px;
    border-radius: 50%;
    object-fit: cover;
    border: 3px solid #ff0000;
  }
  
  .upload-options {
    display: flex;
    gap: 10px;
    justify-content: center;
  }
  
  .upload-btn, .remove-photo-btn, .save-photo-btn {
    padding: 10px 20px;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.3s;
  }
  
  .upload-btn {
    background: #3ea6ff;
    color: white;
  }
  
  .upload-btn:hover {
    background: #2d8feb;
  }
  
  .remove-photo-btn {
    background: #dc2626;
    color: white;
  }
  
  .remove-photo-btn:hover {
    background: #b91c1c;
  }
  
  .save-photo-btn {
    background: #10b981;
    color: white;
    width: 100%;
    justify-content: center;
    margin-top: 20px;
  }
  
  .save-photo-btn:hover {
    background: #059669;
  }
  
  .preview-container {
    margin-top: 20px;
  }
  
  .preview-container h4 {
    color: white;
    margin-bottom: 10px;
  }
  
  .image-preview {
    text-align: center;
    margin-bottom: 20px;
  }
  
  .image-preview img {
    max-width: 100%;
    max-height: 200px;
    border-radius: 8px;
  }
  
  @keyframes slideUp {
    from {
      transform: translateY(50px);
      opacity: 0;
    }
    to {
      transform: translateY(0);
      opacity: 1;
    }
  }
  
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  .toast-message {
    animation: slideIn 0.3s ease;
  }
`;

document.head.appendChild(modalStyles);

// Initialize profile manager
window.profileManager = new ProfilePictureManager();
