import axios from 'axios';
import type { ApiSuccess } from '../types';
import { tokenStore } from './token';

export const api = axios.create({
  // Defaults to the Vite dev proxy; set VITE_API_URL when deploying separately.
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  headers: { 'Content-Type': 'application/json' },
});

/** Attaches the bearer token to every outgoing request. */
api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

type UnauthorizedHandler = () => void;

let onUnauthorized: UnauthorizedHandler | null = null;

/**
 * Lets AuthContext register a logout callback without this module importing
 * React. An expired token then tears down the session everywhere at once
 * instead of leaving the UI half-authenticated.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    const url = axios.isAxiosError(error) ? (error.config?.url ?? '') : '';

    // A 401 from the login/signup forms means "wrong credentials" and belongs
    // to the form. A 401 from anywhere else means the session is gone.
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/signup');

    if (status === 401 && !isAuthAttempt) {
      onUnauthorized?.();
    }

    return Promise.reject(error);
  },
);

/** Unwraps the `{ success, data }` envelope so callers work with the payload. */
export async function unwrap<T>(request: Promise<{ data: ApiSuccess<T> }>): Promise<T> {
  const response = await request;
  return response.data.data;
}
