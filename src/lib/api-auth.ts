import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { getSessionWithLock, getUserWithLock } from '../lib/supabase-lock';

// API Error types
export class AuthorizationError extends Error {
  constructor(message: string = 'Unauthorized') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class PermissionDeniedError extends Error {
  constructor(permission: string) {
    super(`Permission denied: ${permission}`);
    this.name = 'PermissionDeniedError';
  }
}

// Type for API request options
interface ApiRequestOptions {
  requireAuth?: boolean;
  requiredRole?: string;
  requiredPermission?: string;
  requiredPermissions?: string[];
  requireAll?: boolean;
}

// Middleware function for API calls
export async function withAuthorization<T>(
  operation: () => Promise<T>,
  options: ApiRequestOptions
): Promise<T> {
  const { 
    requireAuth = true, 
    requiredRole, 
    requiredPermission, 
    requiredPermissions,
    requireAll = false 
  } = options;

  // Check authentication if required
  if (requireAuth) {
    const { data: { session } } = await getSessionWithLock();
    if (!session?.user) {
      throw new AuthorizationError('Authentication required');
    }
  }

  // Check role if required
  if (requiredRole) {
    const hasRole = await checkUserRole(requiredRole);
    if (!hasRole) {
      throw new AuthorizationError(`Role '${requiredRole}' required`);
    }
  }

  // Check single permission if required
  if (requiredPermission) {
    const hasPerm = await checkUserPermission(requiredPermission);
    if (!hasPerm) {
      throw new PermissionDeniedError(requiredPermission);
    }
  }

  // Check multiple permissions if required
  if (requiredPermissions && requiredPermissions.length > 0) {
    const hasPerms = await checkUserPermissions(requiredPermissions, requireAll);
    if (!hasPerms) {
      throw new PermissionDeniedError(
        requireAll 
          ? `All permissions required: ${requiredPermissions.join(', ')}`
          : `At least one permission required from: ${requiredPermissions.join(', ')}`
      );
    }
  }

  // Execute the operation
  return await operation();
}

// Check if current user has a specific role
async function checkUserRole(roleName: string): Promise<boolean> {
  const { data: { session } } = await getSessionWithLock();
  if (!session?.user) return false;

  const { data, error } = await supabase
    .from('user_roles')
    .select('role:role_id(name)')
    .eq('user_id', session.user.id)
    .eq('role.name', roleName)
    .single();

  return !!data && !error;
}

// Check if current user has a specific permission
async function checkUserPermission(permissionName: string): Promise<boolean> {
  const { data: { session } } = await getSessionWithLock();
  if (!session?.user) return false;

  // Use the has_permission function
  const { data, error } = await supabase.rpc('has_permission', {
    user_uuid: session.user.id,
    permission_name: permissionName,
  });

  return data === true && !error;
}

// Check multiple permissions
async function checkUserPermissions(
  permissionNames: string[], 
  requireAll: boolean
): Promise<boolean> {
  const { data: { session } } = await getSessionWithLock();
  if (!session?.user) return false;

  // Get all user permissions
  const { data, error } = await supabase.rpc('get_user_permissions', {
    user_uuid: session.user.id,
  });

  if (error || !data) return false;

  const userPermissions = (data as any[]).map(p => p.permission_name);

  if (requireAll) {
    return permissionNames.every(p => userPermissions.includes(p));
  } else {
    return permissionNames.some(p => userPermissions.includes(p));
  }
}

// Hook for using authorization in components
export function useAuthorization() {
  const { 
    hasRole, 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions,
    isAdmin,
    isSuperAdmin 
  } = useAuth();

  const check = async (options: ApiRequestOptions): Promise<boolean> => {
    const { 
      requireAuth = true,
      requiredRole, 
      requiredPermission, 
      requiredPermissions,
      requireAll = false 
    } = options;

    if (requireAuth) {
      const { data: { session } } = await getSessionWithLock();
      if (!session?.user) return false;
    }

    if (requiredRole && !hasRole(requiredRole)) return false;
    if (requiredPermission && !hasPermission(requiredPermission)) return false;
    if (requiredPermissions) {
      const hasPerms = requireAll 
        ? hasAllPermissions(requiredPermissions)
        : hasAnyPermission(requiredPermissions);
      if (!hasPerms) return false;
    }

    return true;
  };

  const assert = async (options: ApiRequestOptions): Promise<void> => {
    const authorized = await check(options);
    if (!authorized) {
      throw new AuthorizationError('Unauthorized');
    }
  };

  return {
    check,
    assert,
    hasRole,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    isAdmin,
    isSuperAdmin,
  };
}

// Helper to create authorized API functions
export function createAuthorizedApi<TArgs extends any[], TReturn>(
  operation: (...args: TArgs) => Promise<TReturn>,
  options: ApiRequestOptions
) {
  return async (...args: TArgs): Promise<TReturn> => {
    return withAuthorization(() => operation(...args), options);
  };
}

// Common authorization presets
export const AuthPresets = {
  // Admin only
  adminOnly: {
    requireAuth: true,
    requiredRole: 'admin',
  } as ApiRequestOptions,

  // Superadmin only
  superAdminOnly: {
    requireAuth: true,
    requiredRole: 'superadmin',
  } as ApiRequestOptions,

  // Any authenticated user
  authenticated: {
    requireAuth: true,
  } as ApiRequestOptions,

  // Product management
  productManagement: {
    requireAuth: true,
    requiredPermissions: ['products.create', 'products.update', 'products.delete'],
    requireAll: false,
  } as ApiRequestOptions,

  // Order management
  orderManagement: {
    requireAuth: true,
    requiredPermission: 'orders.update',
  } as ApiRequestOptions,

  // User management
  userManagement: {
    requireAuth: true,
    requiredPermissions: ['users.view', 'users.update', 'users.manage_roles'],
    requireAll: false,
  } as ApiRequestOptions,

  // Finance access
  financeAccess: {
    requireAuth: true,
    requiredPermissions: ['finance.view', 'finance.transactions', 'finance.withdrawals'],
    requireAll: false,
  } as ApiRequestOptions,

  // RBAC management (superadmin only)
  rbacManagement: {
    requireAuth: true,
    requiredPermission: 'rbac.manage',
  } as ApiRequestOptions,
};
