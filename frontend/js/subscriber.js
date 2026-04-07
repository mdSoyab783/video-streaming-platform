// Subscriber Management System
class SubscriberManager {
  constructor() {
    this.token = localStorage.getItem('token');
    this.currentChannelId = null;
  }
  
  // Check if user is logged in
  isLoggedIn() {
    return !!this.token;
  }
  
  // Get subscriber count for a channel
  async getSubscriberCount(channelId) {
    try {
      const response = await fetch(`http://localhost:3000/api/subscribers/count/${channelId}`);
      const data = await response.json();
      return data.count;
    } catch (error) {
      console.error('Error getting subscriber count:', error);
      return 0;
    }
  }
  
  // Check if current user is subscribed
  async isSubscribed(channelId) {
    if (!this.isLoggedIn()) return false;
    
    try {
      const response = await fetch(`http://localhost:3000/api/subscribers/check/${channelId}`, {
        headers: {
          'Authorization': `Bearer ${this.token}`
        }
      });
      const data = await response.json();
      return data.isSubscribed;
    } catch (error) {
      console.error('Error checking subscription:', error);
      return false;
    }
  }
  
  // Subscribe to channel
  async subscribe(channelId) {
    if (!this.isLoggedIn()) {
      this.redirectToLogin();
      return false;
    }
    
    try {
      const response = await fetch(`http://localhost:3000/api/subscribe/${channelId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        this.showMessage('Subscribed successfully!', 'success');
        return true;
      } else {
        const error = await response.json();
        this.showMessage(error.error || 'Subscription failed', 'error');
        return false;
      }
    } catch (error) {
      console.error('Subscribe error:', error);
      this.showMessage('Network error', 'error');
      return false;
    }
  }
  
  // Unsubscribe from channel
  async unsubscribe(channelId) {
    if (!this.isLoggedIn()) {
      this.redirectToLogin();
      return false;
    }
    
    try {
      const response = await fetch(`http://localhost:3000/api/subscribe/${channelId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${this.token}`
        }
      });
      
      if (response.ok) {
        this.showMessage('Unsubscribed successfully', 'info');
        return true;
      } else {
        this.showMessage('Failed to unsubscribe', 'error');
        return false;
      }
    } catch (error) {
      console.error('Unsubscribe error:', error);
      this.showMessage('Network error', 'error');
      return false;
    }
  }
  
  // Toggle subscription
  async toggleSubscribe(channelId, buttonElement) {
    const isCurrentlySubscribed = buttonElement.classList.contains('subscribed');
    
    let success;
    if (isCurrentlySubscribed) {
      success = await this.unsubscribe(channelId);
      if (success) {
        buttonElement.classList.remove('subscribed');
        buttonElement.textContent = 'Subscribe';
      }
    } else {
      success = await this.subscribe(channelId);
      if (success) {
        buttonElement.classList.add('subscribed');
        buttonElement.textContent = 'Subscribed';
      }
    }
    
    // Update subscriber count display
    if (success) {
      this.updateSubscriberCount(channelId);
    }
  }
  
  // Update subscriber count display
  async updateSubscriberCount(channelId) {
    const count = await this.getSubscriberCount(channelId);
    const countElement = document.getElementById('subscriber-count');
    if (countElement) {
      countElement.textContent = this.formatNumber(count);
    }
  }
  
  // Format number (e.g., 1000 -> 1K)
  formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  }
  
  // Show message
  showMessage(message, type) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      padding: 12px 20px;
      background: ${type === 'error' ? '#dc2626' : type === 'success' ? '#10b981' : '#3b82f6'};
      color: white;
      border-radius: 8px;
      z-index: 10000;
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
  
  // Redirect to login
  redirectToLogin() {
    if (confirm('Please login to subscribe to channels')) {
      window.location.href = '/auth.html';
    }
  }
  
  // Create subscribe button HTML
  createSubscribeButton(channelId, isSubscribed, subscriberCount) {
    const button = document.createElement('button');
    button.className = `subscribe-btn ${isSubscribed ? 'subscribed' : ''}`;
    button.innerHTML = `
      <i class="fas ${isSubscribed ? 'fa-check' : 'fa-bell'}"></i>
      <span>${isSubscribed ? 'Subscribed' : 'Subscribe'}</span>
    `;
    
    button.onclick = async () => {
      await this.toggleSubscribe(channelId, button);
    };
    
    return button;
  }
}

// Initialize subscriber manager
window.subscriberManager = new SubscriberManager();
