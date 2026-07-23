import { createContext } from 'react';
import type { LoginCredentials, SignupCredentials, User } from '../types';

/**
 * `loading` is the state that makes a page refresh work: until the token has
 * been exchanged for a user, ProtectedRoute must wait rather than assume the
 * visitor is signed out and redirect them away.
 */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (credentials: LoginCredentials) => Promise<void>;
  signup: (credentials: SignupCredentials) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
