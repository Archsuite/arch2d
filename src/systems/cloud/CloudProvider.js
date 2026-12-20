export class CloudProvider {
  /**
   * Initialize the cloud provider
   */
  async init() {
    throw new Error("Method not implemented.");
  }

  /**
   * Log in a user
   * @param {string} email 
   * @param {string} password 
   */
  async login(email, password) {
    throw new Error("Method not implemented.");
  }

  /**
   * Sign up a new user
   * @param {string} email 
   * @param {string} password 
   */
  async signup(email, password) {
    throw new Error("Method not implemented.");
  }

  /**
   * Log out the active user
   */
  async logout() {
    throw new Error("Method not implemented.");
  }

  /**
   * Get the active user object
   * @returns {Object|null}
   */
  async getActiveUser() {
    throw new Error("Method not implemented.");
  }

  /**
   * Check if running in demo mode
   */
  isDemoMode() {
    return false;
  }

  /**
   * Check if the user is allowed to create a new project
   * @returns {Promise<boolean>}
   */
  async canCreateProject() {
    return true; // Free unlimited for year 1
  }

  /**
   * Save a project to the cloud
   * @param {string} fileName 
   * @param {string} dxfData 
   */
  async saveProject(fileName, dxfData) {
    throw new Error("Method not implemented.");
  }

  /**
   * Load a project by ID
   * @param {string} projectId 
   * @returns {Promise<string>} The DXF data
   */
  async loadProject(projectId) {
    throw new Error("Method not implemented.");
  }

  /**
   * Get a list of the user's projects for the gallery
   * @returns {Promise<Array>}
   */
  async getUserProjects() {
    throw new Error("Method not implemented.");
  }
}
