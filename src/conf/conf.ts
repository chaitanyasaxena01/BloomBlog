export interface AppConfig {
  clerkPublishableKey: string;
  apiUrl: string;
  tinymceApiKey: string;
}

const conf: AppConfig = {
  clerkPublishableKey: String(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''),
  apiUrl: String(import.meta.env.VITE_API_URL || 'http://localhost:9000/api'),
  tinymceApiKey: String(import.meta.env.VITE_TINYMCE_API_KEY || ''),
};

export default conf;
