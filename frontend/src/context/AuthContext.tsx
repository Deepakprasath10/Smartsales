import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { authService, setAccessToken, setUnauthorizedHandler, type UserProfile } from '../services/api';
import { useToast } from './ToastContext';

interface StoredSession {
  accessToken: string;
  expiresAtUtc: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: (options?: { reason?: 'expired' | 'unauthorized' | 'manual' }) => Promise<void>;
}

const SESSION_KEY = 'smartsales_session';
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [expiresAtUtc, setExpiresAtUtc] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const expiryTimerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (expiryTimerRef.current !== null) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  };

  const clearSessionState = useCallback(() => {
    clearTimer();
    sessionStorage.removeItem(SESSION_KEY);
    setAccessToken(null);
    setToken(null);
    setExpiresAtUtc(null);
    setUser(null);
  }, []);

  const logout = useCallback(
    async (options?: { reason?: 'expired' | 'unauthorized' | 'manual' }) => {
      const reason = options?.reason ?? 'manual';
      if (reason === 'manual' && token) {
        try {
          await authService.logout();
        } catch {
          // Ignore network failures during sign-out cleanup
        }
      }

      clearSessionState();

      if (reason === 'expired') {
        toast.warning('Session expired', 'Please sign in again to continue.');
      } else if (reason === 'unauthorized') {
        toast.error('Session unauthorized', 'Your authentication token is invalid or expired.');
      } else {
        toast.info('Signed out', 'You have been signed out of SmartSales.');
      }
    },
    [clearSessionState, toast, token]
  );

  // Schedule auto-logout at JWT expiry
  useEffect(() => {
    clearTimer();
    if (!expiresAtUtc || !token) return;

    const msRemaining = new Date(expiresAtUtc).getTime() - Date.now();
    if (msRemaining <= 0) {
      void logout({ reason: 'expired' });
      return;
    }

    expiryTimerRef.current = window.setTimeout(() => {
      void logout({ reason: 'expired' });
    }, msRemaining);

    return clearTimer;
  }, [expiresAtUtc, token, logout]);

  // Register Axios 401 handler
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void logout({ reason: 'unauthorized' });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Restore active browser tab session if token is still valid
  useEffect(() => {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) {
      setIsInitializing(false);
      return;
    }

    try {
      const parsed = JSON.parse(raw) as StoredSession;
      if (!parsed.accessToken || new Date(parsed.expiresAtUtc).getTime() <= Date.now()) {
        clearSessionState();
        setIsInitializing(false);
        return;
      }

      setAccessToken(parsed.accessToken);
      setToken(parsed.accessToken);
      setExpiresAtUtc(parsed.expiresAtUtc);

      authService
        .me()
        .then((profile) => setUser(profile))
        .catch(() => clearSessionState())
        .finally(() => setIsInitializing(false));
    } catch {
      clearSessionState();
      setIsInitializing(false);
    }
  }, [clearSessionState]);

  const login = async (email: string, password: string) => {
    const auth = await authService.login(email, password);
    const stored: StoredSession = {
      accessToken: auth.accessToken,
      expiresAtUtc: auth.expiresAtUtc,
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(stored));
    setAccessToken(auth.accessToken);
    setToken(auth.accessToken);
    setExpiresAtUtc(auth.expiresAtUtc);
    setUser(auth.user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(token && user),
        isInitializing,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
