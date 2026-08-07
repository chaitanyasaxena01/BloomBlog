import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { Provider } from 'react-redux';
import store from './store/store';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';
import Home from './pages/Home';
import { AuthLayout } from './components';
import { ClerkProvider } from '@clerk/clerk-react';
import conf from './conf/conf';

import AddPost from './pages/AddPost';
import AllPosts from './pages/AllPosts';
import EditPost from './pages/EditPost';
import Login from './pages/Login';
import Post from './pages/Post';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { path: '/', element: <Home /> },
      {
        path: '/login',
        element: (
          <AuthLayout authentication={false}>
            <Login />
          </AuthLayout>
        ),
      },
      {
        path: '/signup',
        element: (
          <AuthLayout authentication={false}>
            <Signup />
          </AuthLayout>
        ),
      },
      {
        path: '/signup/verify-email-address',
        element: (
          <AuthLayout authentication={false}>
            <Signup />
          </AuthLayout>
        ),
      },
      {
        path: '/login/factor-one',
        element: (
          <AuthLayout authentication={false}>
            <Login />
          </AuthLayout>
        ),
      },
      {
        path: '/all-posts',
        element: (
          <AuthLayout authentication>
            <AllPosts />
          </AuthLayout>
        ),
      },
      {
        path: '/add-post',
        element: (
          <AuthLayout authentication>
            <AddPost />
          </AuthLayout>
        ),
      },
      {
        path: '/edit-post/:slug',
        element: (
          <AuthLayout authentication>
            <EditPost />
          </AuthLayout>
        ),
      },
      { path: '/post/:slug', element: <Post /> },
      {
        path: '/dashboard',
        element: (
          <AuthLayout authentication>
            <Dashboard />
          </AuthLayout>
        ),
      },
    ],
  },
]);

function MissingConfigScreen({ message }: { message: string }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8fafc',
        color: '#0f172a',
        fontFamily: 'system-ui, sans-serif',
        padding: '1.5rem',
      }}
    >
      <div
        style={{
          maxWidth: 560,
          background: '#fff',
          border: '1px solid #e2e8f0',
          borderRadius: 12,
          padding: '1.75rem',
          boxShadow: '0 8px 24px rgba(15,23,42,0.06)',
        }}
      >
        <h1 style={{ margin: '0 0 0.75rem', fontSize: '1.35rem' }}>
          BloomBlog is not configured
        </h1>
        <p style={{ margin: '0 0 1rem', lineHeight: 1.5, color: '#475569' }}>
          {message}
        </p>
        <ol style={{ margin: 0, paddingLeft: '1.25rem', lineHeight: 1.7, color: '#334155' }}>
          <li>
            In Vercel → Project → Settings → Environment Variables, add{' '}
            <code>VITE_CLERK_PUBLISHABLE_KEY</code> (from the Clerk dashboard).
          </li>
          <li>
            Optionally set <code>VITE_API_URL</code> and <code>VITE_TINYMCE_API_KEY</code>.
          </li>
          <li>
            <strong>Redeploy</strong> the project. Vite embeds <code>VITE_*</code> values
            at build time — saving env vars alone is not enough.
          </li>
          <li>
            In Clerk → Domains / Allowed origins, add your Vercel URL (e.g.{' '}
            <code>https://your-app.vercel.app</code>).
          </li>
        </ol>
      </div>
    </div>
  );
}

const publishableKey = conf.clerkPublishableKey.trim();
const isValidClerkKey =
  publishableKey.startsWith('pk_test_') || publishableKey.startsWith('pk_live_');

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

const root = ReactDOM.createRoot(rootElement);

if (!isValidClerkKey) {
  root.render(
    <MissingConfigScreen message="Missing or invalid VITE_CLERK_PUBLISHABLE_KEY. Without a real Clerk publishable key the app cannot start (this used to show a blank page)." />
  );
} else {
  root.render(
    <React.StrictMode>
      <ClerkProvider publishableKey={publishableKey}>
        <Provider store={store}>
          <RouterProvider router={router} />
        </Provider>
      </ClerkProvider>
    </React.StrictMode>
  );
}
