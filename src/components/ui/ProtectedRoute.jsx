/**
 * ProtectedRoute.jsx
 *
 * Wraps any POS route. Enforces strict JWT expiration checking on mount,
 * route transitions, and tab focus/visibility changes. If the token is
 * missing or expired, clears stale auth storage and redirects to /pos/login
 * while preserving the intended destination.
 *
 * Supports optional role-based access control via `allowedRoles` prop:
 *   <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
 *     <SettingsPage />
 *   </ProtectedRoute>
 */
import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  useAuthStore,
  selectIsAuthenticated,
  selectRole,
  TOKEN_KEYS,
  isTokenExpired,
  clearAuthStorage,
} from '../../utils/authStore';
import { IS_DEMO_MODE } from '../../config/brand';
import { authenticateDemoRole } from '../../demo/mockApi';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ children, allowedRoles }) {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const userRole = useAuthStore(selectRole);
  const isLoading = useAuthStore((s) => s.isLoading);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const logout = useAuthStore((s) => s.logout);
  const location = useLocation();
  const navigate = useNavigate();

  // Check token validity on mount and on every protected route transition
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEYS.accessToken);
    if (!token || isTokenExpired(token)) {
      if (IS_DEMO_MODE) {
        // Zero-friction Demo Mode access: auto-authenticate as Demo ADMIN
        const user = authenticateDemoRole('ADMIN');
        useAuthStore.setState({ user, isAuthenticated: true, isLoading: false, error: null });
        return;
      }
      clearAuthStorage();
      useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
      navigate('/pos/login', { state: { from: location }, replace: true });
      return;
    }
    restoreSession();
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-validate JWT when the browser tab regains focus or becomes visible
  useEffect(() => {
    const validateOnFocus = () => {
      if (document.visibilityState === 'hidden') return;
      const token = localStorage.getItem(TOKEN_KEYS.accessToken);
      if (!token || isTokenExpired(token)) {
        logout();
      }
    };

    window.addEventListener('focus', validateOnFocus);
    document.addEventListener('visibilitychange', validateOnFocus);
    return () => {
      window.removeEventListener('focus', validateOnFocus);
      document.removeEventListener('visibilitychange', validateOnFocus);
    };
  }, [logout]);

  // In Demo Mode, synchronously ensure a valid token exists before first render
  let rawToken = localStorage.getItem(TOKEN_KEYS.accessToken);
  if (IS_DEMO_MODE && (!rawToken || isTokenExpired(rawToken))) {
    const demoUser = authenticateDemoRole('ADMIN');
    rawToken = localStorage.getItem(TOKEN_KEYS.accessToken);
    if (!isAuthenticated) {
      useAuthStore.setState({ user: demoUser, isAuthenticated: true, isLoading: false, error: null });
    }
  }
  const hasValidToken = Boolean(rawToken && !isTokenExpired(rawToken));

  // While restoring session with a valid token, show a full-page loading spinner
  if (isLoading && hasValidToken) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
        <LoadingSpinner />
      </div>
    );
  }

  // If token is missing/expired or user is not authenticated, clear storage and redirect
  if (!hasValidToken || !isAuthenticated) {
    if (!hasValidToken) {
      clearAuthStorage();
    }
    return <Navigate to="/pos/login" state={{ from: location }} replace />;
  }

  // Role-based access control
  if (allowedRoles && allowedRoles.length > 0) {
    // ADMIN bypasses all role checks
    if (userRole === 'ADMIN') {
      return children;
    }

    if (!allowedRoles.includes(userRole)) {
      return <Navigate to="/pos/dashboard" replace />;
    }
  }

  return children;
}
