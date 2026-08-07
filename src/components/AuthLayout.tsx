import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useAppSelector } from '../store/store';

export interface AuthLayoutProps {
  children: ReactNode;
  authentication?: boolean;
}

export default function AuthLayout({
  children,
  authentication = true,
}: AuthLayoutProps) {
  const navigate = useNavigate();
  const [loader, setLoader] = useState(true);
  const authStatus = useAppSelector((state) => state.auth.status);
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (!isLoaded) {
      setLoader(true);
      return;
    }

    if (authentication && !isSignedIn) {
      navigate('/login');
    } else if (!authentication && isSignedIn) {
      navigate('/');
    }
    setLoader(false);
  }, [isLoaded, isSignedIn, authStatus, navigate, authentication]);

  if (!isLoaded || loader) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500" />
      </div>
    );
  }

  return <>{children}</>;
}
