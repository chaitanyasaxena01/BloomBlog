export interface AppConfig {
  clerkPublishableKey: string;
  apiUrl: string;
  demoMode: boolean;
}

const conf: AppConfig = {
  clerkPublishableKey: String(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''),
  apiUrl: String(import.meta.env.VITE_API_URL || 'http://localhost:9000/api'),
  demoMode: String(import.meta.env.VITE_DEMO_MODE || '').toLowerCase() === 'true',
};

export default conf;
