import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { Provider } from 'react-redux';
import store from './store/store';
import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';
import Home from './pages/Home';
import { AuthLayout } from './components';
import { ClerkProvider } from '@clerk/clerk-react';
import conf from './conf/conf';
import { ThemeProvider } from './lib/theme';
import {
  ClerkSessionProvider,
  DemoSessionProvider,
} from './lib/authContext';

import AddPost from './pages/AddPost';
import EditPost from './pages/EditPost';
import Login from './pages/Login';
import Post from './pages/Post';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import MissingConfigScreen from './components/MissingConfigScreen';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/all-posts', element: <Navigate to="/" replace /> },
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

const publishableKey = conf.clerkPublishableKey.trim();
const isValidClerkKey =
  publishableKey.startsWith('pk_test_') || publishableKey.startsWith('pk_live_');

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

const root = ReactDOM.createRoot(rootElement);

if (conf.demoMode) {
  root.render(
    <React.StrictMode>
      <ThemeProvider>
        <DemoSessionProvider>
          <Provider store={store}>
            <RouterProvider router={router} />
          </Provider>
        </DemoSessionProvider>
      </ThemeProvider>
    </React.StrictMode>
  );
} else if (!isValidClerkKey) {
  root.render(
    <MissingConfigScreen message="Missing or invalid VITE_CLERK_PUBLISHABLE_KEY. Add a valid Clerk key or launch local demo mode with pnpm dev:demo." />
  );
} else {
  root.render(
    <React.StrictMode>
      <ThemeProvider>
        <ClerkProvider publishableKey={publishableKey}>
          <ClerkSessionProvider>
            <Provider store={store}>
              <RouterProvider router={router} />
            </Provider>
          </ClerkSessionProvider>
        </ClerkProvider>
      </ThemeProvider>
    </React.StrictMode>
  );
}
