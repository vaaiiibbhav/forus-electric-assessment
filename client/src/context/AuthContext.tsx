import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler, unwrap } from '../lib/api';
import { tokenStore } from '../lib/token';
import type { AuthPayload, LoginCredentials, SignupCredentials, User } from '../types';
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
  }, []);

  /**
   * Session hydration. The token survives a refresh but the user object does
   * not, so on boot we trade one for the other. Until that resolves the status
   * stays `loading` and no redirect decision is made.
   */
  useEffect(() => {
    if (!tokenStore.get()) {
      setStatus('anonymous');
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const { user: restored } = await unwrap<{ user: User }>(api.get('/auth/me'));
        if (cancelled) return;
        setUser(restored);
        setStatus('authenticated');
      } catch {
        // Expired, revoked or corrupt token — drop it and start clean.
        if (cancelled) return;
        tokenStore.clear();
        setUser(null);
        setStatus('anonymous');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /** Lets a 401 on any request end the session immediately. */
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const authenticate = useCallback((payload: AuthPayload) => {
    // Token first: the very next request must already carry it.
    tokenStore.set(payload.token);
    setUser(payload.user);
    setStatus('authenticated');
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      authenticate(await unwrap<AuthPayload>(api.post('/auth/login', credentials)));
    },
    [authenticate],
  );

  const signup = useCallback(
    async (credentials: SignupCredentials) => {
      authenticate(await unwrap<AuthPayload>(api.post('/auth/signup', credentials)));
    },
    [authenticate],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, signup, logout }),
    [user, status, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
