// Arch2D local-only stub (cloud sync and sign-in removed for desktop-only builds)

class CloudManager {
  constructor() {
    this.isInitialized = true;
    this.user = null;
    if (typeof window !== 'undefined') {
      window.CloudManager = this;
      window.cloudManager = this;
      window.AuthManager = this;
    }
  }

  init() {
    return this;
  }

  isDemoMode() {
    return true;
  }

  getUser() {
    return null;
  }

  async checkAuthGuard() {
    return true;
  }

  async login() {
    return null;
  }

  async signup() {
    return null;
  }

  async logout() {
    return;
  }

  async getRevisions() {
    return [];
  }

  async saveProject() {
    return { ok: false, offline: true };
  }

  async loadProject() {
    return null;
  }

  async listProjects() {
    return [];
  }

  async deleteProject() {
    return false;
  }

  renderUserProjects() {
    if (typeof window !== 'undefined' && typeof window.app?.renderRecentFiles === 'function') {
      window.app.renderRecentFiles();
    }
  }
}

const manager = new CloudManager();
export { CloudManager };
export default manager;
