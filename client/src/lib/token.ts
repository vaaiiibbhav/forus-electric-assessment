const TOKEN_KEY = 'inventory.token';

/**
 * Single owner of the persisted token. Keeping the storage key in one place
 * means the axios interceptor and the auth context can never disagree about
 * where the token lives.
 *
 * localStorage access is wrapped because it throws in Safari private mode and
 * when cookies are blocked entirely.
 */
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  set(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Session simply won't survive a refresh; not worth failing the login.
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};
