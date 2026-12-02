/**
 * authStore.js
 *
 * Zustand store for POS authentication state.
 * Manages JWT access/refresh tokens and user data.
 * Persists tokens in sessionStorage (cleared on tab close).
 * Interfaces with the backend API for login/logout/refresh.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { apiClient } from '../api/apiClient';

// ── Token management helpers ─────────────────────────────────────────────────
export const TOKEN_KEYS = {
  accessToken: 'pos-access-token',
  refreshToken: 'pos-refresh-token',
};

// Clock-skew buffer (seconds) so tokens about to expire are treated as expired
const TOKEN_CLOCK_SKEW_SECONDS = 30;

// 🌟 Use localStorage so tokens persist across multiple browser tabs/windows
function storeToken(key, value) {
  try { localStorage.setItem(key, value); } catch { /* noop */ }
}

function getStoredToken(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function removeToken(key) {
  try { localStorage.removeItem(key); } catch { /* noop */ }
}

/**
 * Clears all persisted POS auth tokens and Zustand auth state from browser storage.
 */
export function clearAuthStorage() {
  removeToken(TOKEN_KEYS.accessToken);
  removeToken(TOKEN_KEYS.refreshToken);
  try {
    localStorage.removeItem('pos-auth');
    sessionStorage.removeItem('pos-auth');
  } catch { /* noop */ }
}

/**
 * Decodes a JWT payload and checks whether the token is missing, malformed,
 * or expired (including a configurable clock-skew buffer in seconds).
 */
export function isTokenExpired(token, bufferSeconds = TOKEN_CLOCK_SKEW_SECONDS) {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) return true;
  try {
    // Convert base64url to standard base64 before decoding
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp !== 'number') return true;
    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp <= nowSeconds + bufferSeconds;
  } catch {
    return true;
  }
}

/**
 * Returns the stored access token only if it exists and is not expired.
 */
export function getValidAccessToken() {
  const token = getStoredToken(TOKEN_KEYS.accessToken);
  if (!token || isTokenExpired(token)) return null;
  return token;
}

// ── Selectors ────────────────────────────────────────────────────────────────
export const selectIsAuthenticated = (s) => s.isAuthenticated;
export const selectUser = (s) => s.user;
export const selectRole = (s) => s.user?.role ?? null;
export const selectIsAdmin = (s) => s.user?.role === 'ADMIN';
export const selectIsCashier = (s) => s.user?.role === 'CASHIER';

// ── Store ────────────────────────────────────────────────────────────────────
export const useAuthStore = create(
  persist(
    (set, get) => ({
      // ── State ──
      user: null,           // { id, name, email, role }
      isAuthenticated: false,
      isLoading: true,      // true while restoring session on mount
      error: null,          // login error message

      // ── Token accessors (stored in sessionStorage) ──
      getAccessToken: () => getStoredToken(TOKEN_KEYS.accessToken),
      getRefreshToken: () => getStoredToken(TOKEN_KEYS.refreshToken),

      // ── Login with email + password ──
      login: async (email, password) => {
        set({ error: null, isLoading: true });
        try {
          const response = await apiClient.post('/auth/login', { email, password });
          const { data } = response;

          if (response.success && data.accessToken) {
            storeToken(TOKEN_KEYS.accessToken, data.accessToken);
            if (data.refreshToken) {
              storeToken(TOKEN_KEYS.refreshToken, data.refreshToken);
            }

            set({
              user: data.user,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return { success: true, user: data.user };
          }

          throw new Error('Login failed: No token received');
        } catch (err) {
          const message = err.message || 'Login failed. Please check your credentials.';
          set({ user: null, isAuthenticated: false, isLoading: false, error: message });
          return { success: false, error: message };
        }
      },

      // ── Logout ──
      // Clean teardown: Clears tokens, storage, and forces atomic redirect directly to /pos/login
      logout: async () => {
        try {
          await apiClient.post('/auth/logout');
        } catch {
          // Best-effort — clear locally even if server call fails
        }

        // 🌟 Clean teardown: Clears cross-tab tokens and storage
        clearAuthStorage();

        set({ user: null, isAuthenticated: false, isLoading: false, error: null });

        // Atomic hard redirect directly to verified POS login route (respecting subpath BASE_URL)
        const basePath = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
        const loginUrl = `${basePath}/pos/login`;
        if (typeof window !== 'undefined' && window.location.pathname !== loginUrl) {
          window.location.href = loginUrl;
        }
      },

      // ── Refresh the access token ──
      refreshSession: async () => {
        const refreshToken = getStoredToken(TOKEN_KEYS.refreshToken);
        if (!refreshToken) {
          set({ user: null, isAuthenticated: false, isLoading: false });
          return false;
        }

        try {
          const response = await apiClient.post('/auth/refresh', { refreshToken });
          const { data } = response;

          if (response.success && data.accessToken) {
            storeToken(TOKEN_KEYS.accessToken, data.accessToken);
            if (data.refreshToken) {
              storeToken(TOKEN_KEYS.refreshToken, data.refreshToken);
            }

            set({
              user: data.user,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return true;
          }

          // Refresh failed — clean up
          removeToken(TOKEN_KEYS.accessToken);
          removeToken(TOKEN_KEYS.refreshToken);
          set({ user: null, isAuthenticated: false, isLoading: false });
          return false;
        } catch {
          removeToken(TOKEN_KEYS.accessToken);
          removeToken(TOKEN_KEYS.refreshToken);
          set({ user: null, isAuthenticated: false, isLoading: false });
          return false;
        }
      },

      // ── Restore session on app boot ──
      restoreSession: async () => {
        const accessToken = getStoredToken(TOKEN_KEYS.accessToken);

        if (!accessToken) {
          set({ isLoading: false });
          return;
        }

        // If token is still valid, try /auth/me to validate
        if (!isTokenExpired(accessToken)) {
          try {
            const response = await apiClient.get('/auth/me');
            if (response.success && response.data?.user) {
              set({
                user: response.data.user,
                isAuthenticated: true,
                isLoading: false,
              });
              return;
            }
          } catch {
            // Token invalid server-side — try refresh
          }
        }

        // Token expired or invalid — try refresh
        const refreshed = await get().refreshSession();
        if (!refreshed) {
          set({ isLoading: false });
        }
      },

      // ── Clear error ──
      clearError: () => set({ error: null }),
    }),
    {
      name: 'pos-auth',
      // 🌟 Use localStorage JSON storage engine so new tabs load with active session
      storage: createJSONStorage(() => localStorage),
      // Persist user object and authentication status across tabs
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);