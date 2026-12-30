import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { SessionRetry } from '@/components/auth/SessionRetry';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import type { ReactElement } from 'react';

export function RequireAuth({
  children,
}: {
  children: ReactElement;
}): ReactElement {
  const { user, startupRetry } = useAuth();
  const location = useLocation();

  if (user === undefined) {
    return startupRetry ? (
      <SessionRetry {...startupRetry} />
    ) : (
      <LoadingFallback />
    );
  }
  if (user === null) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}
