import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAmanah } from '../context/AmanahContext';
import type { UserRole } from '../types/amanah';

interface GuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const RoleGuard: React.FC<GuardProps> = ({ allowedRoles, children }) => {
  const { session } = useAmanah();
  const location = useLocation();

  if (!session) {
    const mode = location.pathname.startsWith('/portal')
      ? '?mode=participant'
      : location.pathname.startsWith('/farm')
      ? '?mode=farm'
      : '';
    return <Navigate to={`/login${mode}`} replace />;
  }

  if (!allowedRoles.includes(session.role)) {
    if (session.role === 'd3_super_admin') return <Navigate to="/super-admin" replace />;
    if (session.role === 'farm_partner') return <Navigate to="/farm" replace />;
    if (session.role === 'participant') return <Navigate to="/portal" replace />;
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
};
