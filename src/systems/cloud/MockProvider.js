import { CloudProvider } from './CloudProvider.js';

export class MockProvider extends CloudProvider {
  constructor() {
    super();
    this.demoMode = window.location.search.includes('mode=demo');
  }

  async init() {
    console.log('[MockProvider] Initialized local storage mock backend.');
  }

  async login(email, password) {
    if (this.demoMode) return { email: 'demo@dsacad.com', name: 'Demo User' };
    const cleanEmail = (email || '').trim().toLowerCase();
    
    // Owner bypass
    if (cleanEmail.startsWith('dsalesarchitect') || cleanEmail.includes('dsalesarchitect')) {
      const ownerUser = {
        id: 'owner_' + cleanEmail.replace(/[^a-zA-Z0-9]/g, '_'),
        email: cleanEmail,
        name: cleanEmail.includes('client') ? 'David Sales (Client Account)' : 'David Sales (Owner)',
        isOwner: true
      };
      localStorage.setItem('cad_active_user', JSON.stringify(ownerUser));
      try { localStorage.setItem('narra2d_owner_session', JSON.stringify(ownerUser)); } catch(e){}
      return ownerUser;
    }

    const users = JSON.parse(localStorage.getItem('cad_users') || '[]');
    let user = users.find(u => u.email === cleanEmail && u.password === password);
    if (!user) {
      // Auto-create local user session if valid email and password provided
      user = { id: Date.now().toString(), email: cleanEmail, password, name: cleanEmail.split('@')[0], createdAt: new Date().toISOString() };
      users.push(user);
      localStorage.setItem('cad_users', JSON.stringify(users));
    }
    localStorage.setItem('cad_active_user', JSON.stringify(user));
    return user;
  }

  async signup(email, password, name) {
    if (this.demoMode) return;
    const users = JSON.parse(localStorage.getItem('cad_users') || '[]');
    if (users.find(u => u.email === email)) throw new Error('Email already exists');
    
    const newUser = { id: Date.now().toString(), email, password, name, createdAt: new Date().toISOString() };
    users.push(newUser);
    localStorage.setItem('cad_users', JSON.stringify(users));
    localStorage.setItem('cad_active_user', JSON.stringify(newUser));
    return newUser;
  }

  async logout() {
    localStorage.removeItem('cad_active_user');
  }

  async getActiveUser() {
    if (this.demoMode) return { email: 'demo@dsacad.com', name: 'Demo User' };
    const user = localStorage.getItem('cad_active_user');
    return user ? JSON.parse(user) : null;
  }

  isDemoMode() {
    return this.demoMode;
  }

  async canCreateProject() {
    return true;
  }

  async saveProject(fileName, dxfData, projectId = null) {
    if (this.demoMode) return 'demo-id';
    
    const user = await this.getActiveUser();
    if (!user) throw new Error('User not authenticated');

    const projects = JSON.parse(localStorage.getItem(`cad_projects_${user.id}`) || '[]');
    
    let proj = null;
    if (projectId) {
      proj = projects.find(p => p.id === projectId);
    } else if (fileName && !fileName.toLowerCase().startsWith('untitled')) {
      proj = projects.find(p => p.name === fileName);
    }

    if (proj) {
      proj.name = fileName;
      proj.data = dxfData;
      proj.lastModified = new Date().toISOString();
    } else {
      proj = {
        id: projectId || ('proj_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
        name: fileName,
        data: dxfData,
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString()
      };
      projects.push(proj);
    }
    
    localStorage.setItem(`cad_projects_${user.id}`, JSON.stringify(projects));
    return proj.id;
  }

  async loadProject(projectId) {
    const user = await this.getActiveUser();
    if (!user) throw new Error('User not authenticated');

    const projects = JSON.parse(localStorage.getItem(`cad_projects_${user.id}`) || '[]');
    const proj = projects.find(p => p.id === projectId);
    
    if (!proj) throw new Error('Project not found');
    return proj.data;
  }

  async getUserProjects() {
    const user = await this.getActiveUser();
    if (!user) return [];
    return JSON.parse(localStorage.getItem(`cad_projects_${user.id}`) || '[]');
  }
  
  async saveRevision(projectId, dxfData) {
    if (this.demoMode || !projectId) return;
    const key = `cad_revisions_${projectId}`;
    const revs = JSON.parse(localStorage.getItem(key) || '[]');
    revs.push({
      id: Date.now().toString(),
      projectId,
      data: dxfData,
      createdAt: new Date().toISOString()
    });
    // Keep max 20 revisions
    if (revs.length > 20) revs.shift();
    localStorage.setItem(key, JSON.stringify(revs));
  }
  
  async getRevisions(projectId) {
    if (this.demoMode || !projectId) return [];
    const key = `cad_revisions_${projectId}`;
    const revs = JSON.parse(localStorage.getItem(key) || '[]');
    return revs.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
}
