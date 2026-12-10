import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useAuth, useClerk, useUser } from '@clerk/clerk-react';
import type { AuthUser } from '../types';
import {
  SessionContext,
  type SessionContextValue,
} from './sessionContext';

const DEMO_USER: AuthUser = {
  id: 'demo-author',
  name: 'Maya Lin',
  email: 'maya@bloomblog.dev',
};

export function ClerkSessionProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();

  const mappedUser = useMemo<AuthUser | null>(() => {
    if (!userId || !user) return null;
    return {
      id: userId,
      name:
        `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
        user.username ||
        'Author',
      email: user.primaryEmailAddress?.emailAddress || '',
    };
  }, [userId, user]);

  const stableGetToken = useCallback(async () => {
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [getToken]);

  const stableSignOut = useCallback(async () => {
    await signOut();
  }, [signOut]);

  const value = useMemo<SessionContextValue>(
    () => ({
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      isDemo: false,
      user: mappedUser,
      getToken: stableGetToken,
      signOut: stableSignOut,
    }),
    [isLoaded, isSignedIn, mappedUser, stableGetToken, stableSignOut]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function DemoSessionProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(true);

  const getToken = useCallback(
    async () => (signedIn ? 'demo-token' : null),
    [signedIn]
  );

  const signOut = useCallback(async () => {
    setSignedIn(false);
  }, []);

  const signInDemo = useCallback(() => {
    setSignedIn(true);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      isLoaded: true,
      isSignedIn: signedIn,
      isDemo: true,
      user: signedIn ? DEMO_USER : null,
      getToken,
      signOut,
      signInDemo,
    }),
    [signedIn, getToken, signOut, signInDemo]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}
