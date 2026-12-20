import { MockProvider } from './cloud/MockProvider.js';
import { SupabaseProvider } from './cloud/SupabaseProvider.js';

class CloudManager {
  constructor() {
    this.config = {
      // Set to 'supabase' for full cloud auth & persistence with offline fallback
      activeProvider: 'supabase', 
      
      // Paste your Supabase URL and Anon Key here if cloud is re-enabled in the future
      supabaseUrl: 'https://fwkkytterlkoprvkwzzf.supabase.co',
      supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3a2t5dHRlcmxrb3Bydmt3enpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYxMDAyMjcsImV4cCI6MjEwMTY3NjIyN30.q3pjvCYVhqzsnEJcuJFthdBLus-kKydJR1j9tYQVx-M'
    };
    
    if (this.config.activeProvider === 'supabase') {
      this.provider = new SupabaseProvider(this.config);
    } else {
      this.provider = new MockProvider();
    }
  }

  async init() {
    if (!this.provider) {
      if (this.config.activeProvider === 'supabase') {
        this.provider = new SupabaseProvider(this.config);
      } else {
        this.provider = new MockProvider();
      }
    }
    
    await this.provider.init();
    
    // Attach to window so legacy code and inline HTML handlers can still call it
    window.CloudManager = this;
    // Keep a deprecated AuthManager alias just in case, to prevent instant crashes
    window.AuthManager = this;
  }

  // --- Delegate all calls to the active provider ---

  async login(email, password) {
    return this.provider.login(email, password);
  }

  async signup(email, password, name) {
    return this.provider.signup(email, password, name);
  }

  async logout() {
    try {
      if (this.provider && typeof this.provider.logout === 'function') {
        await Promise.race([
          this.provider.logout(),
          new Promise(resolve => setTimeout(resolve, 1200))
        ]);
      }
    } catch (e) {
      console.warn('[CloudManager] Logout error:', e);
    } finally {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('narra2d_owner_session');
          localStorage.removeItem('zynecad_owner_session');
          for (let i = localStorage.length - 1; i >= 0; i--) {
            const key = localStorage.key(i);
            if (key && (key.startsWith('sb-') || key.includes('supabase') || key.includes('auth-token'))) {
              localStorage.removeItem(key);
            }
          }
        }
      } catch(e){}

      const isElectron = (navigator.userAgent.toLowerCase().indexOf(' electron/') > -1) ||
                         (typeof window !== 'undefined' && (window.require || window.electronIpc || window.location.protocol === 'file:'));
      if (isElectron) {
        window.location.href = 'login.html';
      } else {
        window.location.href = 'index.html';
      }
    }
  }

  async getActiveUser() {
    return this.provider.getActiveUser();
  }

  isDemoMode() {
    return this.provider.isDemoMode();
  }

  async canCreateProject() {
    return this.provider.canCreateProject();
  }

  async saveProject(fileName, dxfData, projectId = null) {
    // Project saves directly to user PC, no cloud saving
    return { success: true, localOnly: true };
  }

  async loadProject(projectId) {
    return this.provider.loadProject(projectId);
  }

  async getUserProjects() {
    return this.provider.getUserProjects();
  }

  async saveRevision(projectId, dxfData) {
    if (this.provider.saveRevision) {
      return this.provider.saveRevision(projectId, dxfData);
    }
  }

  async getRevisions(projectId) {
    if (this.provider.getRevisions) {
      return this.provider.getRevisions(projectId);
    }
    return [];
  }

  // --- UI Helpers (Migrated from old AuthManager) ---

  async checkAuthGuard() {
    // SaaS / Web version allows direct launching without sign-in requirement
    return;
  }

  showDemoSignupModal() {
    alert("You are in Demo Mode. Please sign up for a free account to save files.");
  }

  showUpgradeModal() {
    alert("You have reached the project limit. Please upgrade to Pro.");
  }

  async renderUserProjects() {
    let user = null;
    try {
      user = await this.getActiveUser();
    } catch (e) {
      console.warn('[CloudManager] User check failed, falling back to local files:', e);
    }

    if (!user) {
      if (window.app && typeof window.app.renderRecentFiles === 'function') {
        window.app.renderRecentFiles();
      }
      return;
    }
    
    const container = document.getElementById('recentProjectsGrid');
    const emptyState = document.getElementById('homeEmptyState');
    if (!container) return;
    
    container.innerHTML = '<div style="color:var(--text-secondary); padding:30px; grid-column: 1 / -1; text-align:center;">Loading cloud projects...</div>';
    
    const projects = await this.getUserProjects();
    container.innerHTML = '';

    const countEl = document.getElementById('homeModelsCount');
    const statDrawings = document.getElementById('homeStatTotalDrawings');
    const cloudSyncVal = document.getElementById('homeStatCloudSync');
    if (countEl) countEl.textContent = projects.length;
    if (statDrawings) statDrawings.textContent = projects.length;
    if (cloudSyncVal) cloudSyncVal.textContent = 'Synced (Cloud)';
    
    if (projects.length === 0) {
      if (emptyState) emptyState.style.display = 'flex';
      return;
    } else {
      if (emptyState) emptyState.style.display = 'none';
    }
    
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    projects.forEach(proj => {
      const el = document.createElement('div');
      el.className = 'home-project-card';
      
      const dateStr = new Date(proj.lastModified).toLocaleDateString();
      const sizeStr = proj.size || '114 KB';
      const versionStr = proj.version || 'v1.0';

      const thumbContainer = document.createElement('div');
      thumbContainer.className = 'home-project-thumb';
      thumbContainer.style.backgroundSize = 'cover';
      thumbContainer.style.backgroundPosition = 'center';

      const badge = document.createElement('div');
      badge.className = 'home-card-badge';
      badge.textContent = 'Local';
      thumbContainer.appendChild(badge);

      // Check if real thumbnail is already cached
      let cachedThumb = localStorage.getItem('dsa_recent_thumb_' + proj.id) || localStorage.getItem('dsa_recent_thumb_' + proj.name);
      
      if (!cachedThumb) {
        // Check if DXF is cached locally
        const cachedDxf = localStorage.getItem('narra2d_cache_id_' + proj.id) || localStorage.getItem('narra2d_cache_' + proj.name) || localStorage.getItem('synecad_cache_id_' + proj.id) || localStorage.getItem('synecad_cache_' + proj.name);
        if (cachedDxf && window.app && typeof window.app.generateThumbnailFromDXF === 'function') {
          cachedThumb = window.app.generateThumbnailFromDXF(cachedDxf);
          if (cachedThumb) {
            try { localStorage.setItem('dsa_recent_thumb_' + proj.id, cachedThumb); } catch(e){}
          }
        }
      }

      if (cachedThumb) {
        thumbContainer.style.backgroundImage = `url(${cachedThumb})`;
      } else {
        // Add temporary placeholder SVG while fetching in background
        const placeholderWrapper = document.createElement('div');
        placeholderWrapper.className = 'home-thumb-placeholder';
        placeholderWrapper.style.width = '100%';
        placeholderWrapper.style.height = '100%';
        placeholderWrapper.innerHTML = window.app && window.app.generateArchitecturalSVG ? window.app.generateArchitecturalSVG(isLight) : '';
        thumbContainer.appendChild(placeholderWrapper);
        
        // Background fetch real drawing to generate live 1st page thumbnail
        (async () => {
          try {
            const data = await this.loadProject(proj.id);
            if (data && window.app && typeof window.app.generateThumbnailFromDXF === 'function') {
              const liveThumb = window.app.generateThumbnailFromDXF(data);
              if (liveThumb) {
                try { localStorage.setItem('dsa_recent_thumb_' + proj.id, liveThumb); } catch(e){}
                thumbContainer.style.backgroundImage = `url(${liveThumb})`;
                placeholderWrapper.remove();
              }
            }
          } catch(err){}
        })();
      }

      const infoContainer = document.createElement('div');
      infoContainer.className = 'home-project-info';
      infoContainer.innerHTML = `
        <div class="home-project-name-row">
          <h4 class="home-project-name" title="Double click to rename">${proj.name}</h4>
        </div>
        <div class="home-project-meta">
          <span>Edited ${dateStr}</span>
          <span class="home-meta-dot">•</span>
          <span class="home-size-tag">${sizeStr}</span>
          <span class="home-version-tag">${versionStr}</span>
        </div>
      `;

      el.appendChild(thumbContainer);
      el.appendChild(infoContainer);
      
      el.onclick = async () => {
        if (el.dataset.loading === 'true') return;
        el.dataset.loading = 'true';
        const titleEl = el.querySelector('.home-project-name');
        const origTitle = titleEl ? titleEl.textContent : proj.name;
        if (titleEl) titleEl.textContent = 'Opening drawing...';
        el.style.opacity = '0.6';
        el.style.cursor = 'wait';

        try {
          if (window.app && window.app.documents) {
            // 1. Check if already open in another tab
            const existingIdx = window.app.documents.findIndex(d => (d.projectId && d.projectId === proj.id) || d.fileName === proj.name);
            if (existingIdx !== -1) {
              window.app.switchDocument(existingIdx);
              window.app.showToast(`Switched to open tab: ${proj.name}`, 'info');
              const hs = document.getElementById('homeScreen');
              if (hs) {
                hs.classList.add('hidden');
                setTimeout(() => { hs.style.display = 'none'; }, 250);
              }
              return;
            }

            // 2. Guard active tab: if active doc has content or is not pristine, create new document tab
            window.app.saveActiveDocumentState();
            const activeDoc = window.app.documents[window.app.activeDocumentIndex];
            const isPristine = (doc) => {
              if (!doc) return true;
              return !doc.currentFilePath && !doc.projectId && !doc.isDirty &&
                     (!doc.entities || doc.entities.length === 0) &&
                     (doc.fileName || '').toLowerCase().startsWith('untitled');
            };
            if (!isPristine(activeDoc) || (window.app.entities && window.app.entities.length > 0) || window.app.isDirty || window.app.currentFilePath) {
              window.app.newDocument('blank');
            }
          }

          const data = await this.loadProject(proj.id);
          if (!data) throw new Error("Empty drawing data returned from server.");
          await window.app.loadDXFContent(data);
          window.app.fileName = proj.name;
          window.app.projectId = proj.id;
          if (window.app.documents && window.app.documents[window.app.activeDocumentIndex]) {
            window.app.documents[window.app.activeDocumentIndex].fileName = proj.name;
            window.app.documents[window.app.activeDocumentIndex].projectId = proj.id;
            window.app.documents[window.app.activeDocumentIndex].isDirty = false;
          }
          if (typeof window.app.markClean === 'function') window.app.markClean();
          window.app.saveActiveDocumentState();
          window.app.renderTabsUI();
          window.app.cmdLog(`Loaded project: ${proj.name}`);
          const hs = document.getElementById('homeScreen');
          if (hs) {
            hs.classList.add('hidden');
            setTimeout(() => { hs.style.display = 'none'; }, 250);
          }
        } catch(e) {
          el.dataset.loading = 'false';
          if (titleEl) titleEl.textContent = origTitle;
          el.style.opacity = '1';
          el.style.cursor = 'pointer';
          alert('Failed to load project: ' + e.message);
        }
      };
      
      container.appendChild(el);
    });
  }
}

// Auto-initialize
const manager = new CloudManager();
manager.init();
export default manager;
