import { ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';

interface PermissionGuardProps {
  permission?: string;
  permissions?: string[];
  requireAll?: boolean;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Component that conditionally renders children based on user permissions
 */
export function PermissionGuard({
  permission,
  permissions,
  requireAll = false,
  children,
  fallback = null,
}: PermissionGuardProps) {
  const { hasPermission, hasAnyPermission, hasAllPermissions, loading } = useAuth();

  if (loading) {
    return null;
  }

  // Check single permission
  if (permission) {
    if (!hasPermission(permission)) {
      return <>{fallback}</>;
    }
    return <>{children}</>;
  }

  // Check multiple permissions
  if (permissions && permissions.length > 0) {
    const hasAccess = requireAll
      ? hasAllPermissions(permissions)
      : hasAnyPermission(permissions);

    if (!hasAccess) {
      return <>{fallback}</>;
    }
    return <>{children}</>;
  }

  // No permission requirements specified - render children
  return <>{children}</>;
}

interface RoleGuardProps {
  role: string;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Component that conditionally renders children based on user role
 */
export function RoleGuard({ role, children, fallback = null }: RoleGuardProps) {
  const { hasRole, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!hasRole(role)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

interface AdminGuardProps {
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Component that conditionally renders children for admin users only
 */
export function AdminGuard({ children, fallback = null }: AdminGuardProps) {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!isAdmin) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

interface SuperAdminGuardProps {
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Component that conditionally renders children for superadmin users only
 */
export function SuperAdminGuard({ children, fallback = null }: SuperAdminGuardProps) {
  const { isSuperAdmin, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!isSuperAdmin) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
