const conf = {
  clerkPublishableKey: String(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''),
  apiUrl: String(import.meta.env.VITE_API_URL || 'http://localhost:9000/api'),
  tinymceApiKey: String(import.meta.env.VITE_TINYMCE_API_KEY || ''),
}

export default conf
