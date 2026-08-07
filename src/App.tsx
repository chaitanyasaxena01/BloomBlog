import { useState, useEffect } from 'react';
import './App.css';
import { login, logout } from './store/authSlice';
import { Footer, Header } from './components';
import { Outlet } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import apiService from './lib/api';
import { useAppDispatch } from './store/store';
import { getErrorMessage, type AuthUser } from './types';

function App() {
  const [loading, setLoading] = useState(true);
  const dispatch = useAppDispatch();
  const { isLoaded, userId, getToken } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    if (!isLoaded) return;
    apiService.setTokenGetter(async () => {
      try {
        return await getToken();
      } catch {
        return null;
      }
    });
  }, [isLoaded, getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    const sync = async () => {
      if (userId && user) {
        const userData: AuthUser = {
          id: userId,
          name:
            `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
            user.username ||
            'User',
          email: user.primaryEmailAddress?.emailAddress || '',
        };
        dispatch(login(userData));

        try {
          await apiService.syncUser({
            name: userData.name,
            email: userData.email,
          });
        } catch (err: unknown) {
          console.warn('User sync failed:', getErrorMessage(err));
        }
      } else {
        dispatch(logout());
      }
      setLoading(false);
    };

    void sync();
  }, [isLoaded, userId, user, dispatch]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-wrap content-between bg-gradient-to-b from-secondary-50 to-secondary-100">
      <div className="w-full block">
        <Header />
        <main className="min-h-[70vh]">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default App;
