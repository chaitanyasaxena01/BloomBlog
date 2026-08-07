/**
 * Clerk is the source of truth for authentication.
 * Prefer useAuth / useUser / useClerk in components.
 */
export class AuthService {
  createAccount(): Promise<never> {
    return Promise.reject(
      new Error('Use Clerk SignUp component for account creation')
    );
  }

  login(): Promise<never> {
    return Promise.reject(new Error('Use Clerk SignIn component for login'));
  }

  getCurrentUser(): Promise<null> {
    return Promise.resolve(null);
  }

  logout(): Promise<never> {
    return Promise.reject(new Error('Use Clerk signOut() for logout'));
  }
}

const authService = new AuthService();
export default authService;
