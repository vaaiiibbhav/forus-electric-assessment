import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { FullPageSpinner } from './ui/Spinner';

/**
 * Guards authenticated routes.
 *
 * The `loading` branch is what makes a refresh on /dashboard work: without it,
 * the first render sees `user === null` and redirects to /login before the
 * session has had a chance to hydrate.
 */
export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <FullPageSpinner label="Restoring session" />;
  }

  if (status === 'anonymous') {
    // `state.from` sends the visitor back where they were headed after login.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

/** Keeps an already-authenticated visitor off the login and signup screens. */
export function PublicOnlyRoute() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <FullPageSpinner label="Restoring session" />;
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
