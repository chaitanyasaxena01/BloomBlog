import { createContext, useContext } from 'react';
import type { AuthUser } from '../types';

export interface SessionContextValue {
  isLoaded: boolean;
  isSignedIn: boolean;
  isDemo: boolean;
  user: AuthUser | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
  signInDemo?: () => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used inside a SessionProvider');
  }
  return ctx;
}
