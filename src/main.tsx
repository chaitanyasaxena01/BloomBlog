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
import MissingConfigScreen from './components/MissingConfigScreen';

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
