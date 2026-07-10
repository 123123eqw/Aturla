import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAuth?: boolean;
  requiredRole?: string;
  requiredPermission?: string;
  requiredPermissions?: string[];
  requireAll?: boolean; // If true, all permissions required; if false, any permission suffices
  fallback?: ReactNode;
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  requireAuth,
  requiredRole,
  requiredPermission,
  requiredPermissions,
  requireAll = false,
  fallback,
  redirectTo = '/login',
}: ProtectedRouteProps) {
  const { user, loading, hasRole, hasPermission, hasAnyPermission, hasAllPermissions } = useAuth();
  const location = useLocation();

  // Show loading spinner while checking auth
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Auth guard: requireAuth defaults to true (protected by default).
  // Set requireAuth={false} explicitly for public pages that optionally use auth state.
  if (requireAuth !== false && !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Check role requirement
  if (requiredRole && !hasRole(requiredRole)) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Akses Ditolak</h1>
          <p className="text-gray-600 mb-6">
            Anda tidak memiliki role <strong>{requiredRole}</strong> yang diperlukan untuk mengakses halaman ini.
          </p>
          <button
            onClick={() => window.history.back()}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
          >
            Kembali
          </button>
        </div>
      </div>
    );
  }

  // Check single permission requirement
  if (requiredPermission && !hasPermission(requiredPermission)) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Akses Ditolak</h1>
          <p className="text-gray-600 mb-6">
            Anda tidak memiliki permission <strong>{requiredPermission}</strong> yang diperlukan untuk mengakses halaman ini.
          </p>
          <button
            onClick={() => window.history.back()}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
          >
            Kembali
          </button>
        </div>
      </div>
    );
  }

  // Check multiple permissions requirement
  if (requiredPermissions && requiredPermissions.length > 0) {
    const hasAccess = requireAll 
      ? hasAllPermissions(requiredPermissions)
      : hasAnyPermission(requiredPermissions);

    if (!hasAccess) {
      if (fallback) {
        return <>{fallback}</>;
      }
      return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
          <div className="text-center max-w-md">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Akses Ditolak</h1>
            <p className="text-gray-600 mb-6">
              Anda tidak memiliki permission yang diperlukan untuk mengakses halaman ini.
              {requireAll 
                ? ` Diperlukan semua: ${requiredPermissions.join(', ')}`
                : ` Diperlukan salah satu: ${requiredPermissions.join(', ')}`
              }
            </p>
            <button
              onClick={() => window.history.back()}
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
            >
              Kembali
            </button>
          </div>
        </div>
      );
    }
  }

  // All checks passed - render children
  return <>{children}</>;
}

// Specialized route guards
export function AdminRoute({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <ProtectedRoute 
      requiredRole="admin" 
      fallback={fallback}
    >
      {children}
    </ProtectedRoute>
  );
}

export function SuperAdminRoute({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <ProtectedRoute 
      requiredRole="superadmin" 
      fallback={fallback}
    >
      {children}
    </ProtectedRoute>
  );
}

// Permission-based route guards
export function PermissionRoute({ 
  permission, 
  permissions, 
  requireAll = false,
  children, 
  fallback 
}: { 
  permission?: string;
  permissions?: string[];
  requireAll?: boolean;
  children: ReactNode; 
  fallback?: ReactNode 
}) {
  return (
    <ProtectedRoute 
      requiredPermission={permission}
      requiredPermissions={permissions}
      requireAll={requireAll}
      fallback={fallback}
    >
      {children}
    </ProtectedRoute>
  );
}
