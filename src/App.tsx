import { useState, useEffect } from 'react';
import './App.css';
import { login, logout } from './store/authSlice';
import { Footer, Header } from './components';
import { Outlet } from 'react-router-dom';
import apiService from './lib/api';
import { useAppDispatch } from './store/store';
import { getErrorMessage } from './types';
import { useSession } from './lib/sessionContext';

function App() {
  const [loading, setLoading] = useState(true);
  const dispatch = useAppDispatch();
  const { isLoaded, isSignedIn, user, getToken } = useSession();

  useEffect(() => {
    if (!isLoaded) return;
    apiService.setTokenGetter(getToken);
  }, [isLoaded, getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    const sync = async () => {
      if (isSignedIn && user) {
        dispatch(login(user));
        try {
          await apiService.syncUser({
            name: user.name,
            email: user.email,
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
  }, [isLoaded, isSignedIn, user, dispatch]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fafaf8] dark:bg-[#111110]">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-secondary-200 dark:border-secondary-700 border-t-primary-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fafaf8] text-secondary-900 dark:bg-[#111110] dark:text-secondary-100 transition-colors">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default App;
