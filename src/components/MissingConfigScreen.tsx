export default function MissingConfigScreen({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-900 p-6">
      <div className="max-w-xl bg-white border border-stone-200 rounded-2xl p-8 shadow-sm">
        <h1 className="text-xl font-semibold mb-3">BloomBlog needs configuration</h1>
        <p className="text-stone-600 leading-relaxed mb-4">{message}</p>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-stone-700 leading-relaxed">
          <li>
            Set <code className="bg-stone-100 px-1.5 py-0.5 rounded">VITE_CLERK_PUBLISHABLE_KEY</code>{' '}
            to your Clerk publishable key, or run{' '}
            <code className="bg-stone-100 px-1.5 py-0.5 rounded">pnpm dev:demo</code> for local demo mode.
          </li>
          <li>
            Set <code className="bg-stone-100 px-1.5 py-0.5 rounded">VITE_API_URL</code> to your Express API URL.
          </li>
          <li>
            Redeploy after updating environment variables because Vite embeds them at build time.
          </li>
        </ol>
      </div>
    </div>
  );
}
