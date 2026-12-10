import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../lib/sessionContext';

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
  const { isLoaded, isSignedIn } = useSession();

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
  }, [isLoaded, isSignedIn, navigate, authentication]);

  if (!isLoaded || loader) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-secondary-200 dark:border-secondary-700 border-t-primary-600" />
      </div>
    );
  }

  return <>{children}</>;
}
