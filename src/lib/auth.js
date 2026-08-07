// Clerk is the source of truth for authentication.
// Prefer useAuth / useUser / useClerk hooks in components.
// This module is kept only for any legacy imports.

export class AuthService {
  async createAccount() {
    throw new Error('Use Clerk SignUp component for account creation');
  }

  async login() {
    throw new Error('Use Clerk SignIn component for login');
  }

  async getCurrentUser() {
    return null;
  }

  async logout() {
    throw new Error('Use Clerk signOut() for logout');
  }
}

const authService = new AuthService();
export default authService;
