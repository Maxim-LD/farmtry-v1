import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getDefaultRouteForRole, normalizeUserRole, useAuth } from '@/context/AuthContext';
import { Spinner } from '@/components/ui/Spinner';
import type { UserRole } from '@/types/api';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  loginPath?: string;
}

export function ProtectedRoute({ allowedRoles, loginPath = '/login' }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-light">
        <Spinner size="lg" label="Checking session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }

  const normalizedRole = normalizeUserRole(user.role);
  if (!allowedRoles.includes(normalizedRole)) {
    return <Navigate to={getDefaultRouteForRole(normalizedRole)} replace />;
  }

  return <Outlet />;
}
