import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { getSessionWithLock } from '../lib/supabase-lock';

export interface Role {
  id: string;
  name: string;
  description: string;
  is_system_role: boolean;
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description: string;
}

interface UseAuthReturn {
  user: any | null;
  loading: boolean;
  roles: Role[];
  permissions: Permission[];
  isSuperAdmin: boolean;
  isAdmin: boolean;
  hasRole: (roleName: string) => boolean;
  hasPermission: (permissionName: string) => boolean;
  hasAnyPermission: (permissionNames: string[]) => boolean;
  hasAllPermissions: (permissionNames: string[]) => boolean;
  canAccess: (resource: string, action: string) => boolean;
  refreshPermissions: () => Promise<void>;
}

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [rbacLoaded, setRbacLoaded] = useState(false);

  // Fetch current user session only (lightweight)
  const fetchUserSession = useCallback(async () => {
    try {
      const { data: { session } } = await getSessionWithLock();
      
      if (!session?.user) {
        setUser(null);
        setRoles([]);
        setPermissions([]);
        setLoading(false);
        return;
      }

      setUser(session.user);
      setLoading(false);
    } catch (error) {
      console.error('Error in useAuth:', error);
      setLoading(false);
    }
  }, []);

  // Fetch RBAC data ONLY when needed (lazy-loaded)
  const fetchRBAC = useCallback(async () => {
    if (rbacLoaded || !user) return;

    try {
      // Fetch user roles with role details.
      // Use a simple select without foreign-key embedding to avoid PostgREST
      // 400 errors when the relationship hint isn't cached or the table is missing.
      const { data: userRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('role_id')
        .eq('user_id', user.id);

      if (rolesError) {
        // RBAC tables may not exist in this environment — fail silently.
        // isAdmin will fall back to profiles.role check below.
        setRbacLoaded(true);
        return;
      }

      const roleIds = (userRoles || []).map((ur: any) => ur.role_id).filter(Boolean);

      if (roleIds.length === 0) {
        setRoles([]);
        setPermissions([]);
        setRbacLoaded(true);
        return;
      }

      // Fetch role details separately
      const { data: rolesData, error: rolesFetchError } = await supabase
        .from('roles')
        .select('id, name, description, is_system_role')
        .in('id', roleIds);

      if (rolesFetchError) {
        setRbacLoaded(true);
        return;
      }

      const userRoleList: Role[] = rolesData || [];
      setRoles(userRoleList);

      // Fetch permissions for all user roles
      const { data: rolePermissions, error: permError } = await supabase
        .from('role_permissions')
        .select('permission_id')
        .in('role_id', roleIds);

      if (permError || !rolePermissions?.length) {
        setPermissions([]);
        setRbacLoaded(true);
        return;
      }

      const permissionIds = rolePermissions.map((rp: any) => rp.permission_id).filter(Boolean);

      const { data: permsData, error: permsFetchError } = await supabase
        .from('permissions')
        .select('id, name, resource, action, description')
        .in('id', permissionIds);

      if (permsFetchError) {
        setPermissions([]);
        setRbacLoaded(true);
        return;
      }

      // Deduplicate permissions
      const permissionMap = new Map();
      (permsData || []).forEach((p: any) => {
        if (!permissionMap.has(p.id)) permissionMap.set(p.id, p);
      });

      setPermissions(Array.from(permissionMap.values()));
      setRbacLoaded(true);
    } catch (error) {
      // Silently ignore — RBAC is optional, admin check falls back to profiles.role
      setRbacLoaded(true);
    }
  }, [user, rbacLoaded]);

  // Initial fetch — session only (fast)
  useEffect(() => {
    fetchUserSession();

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        setUser(session?.user ?? null);
        setRbacLoaded(false); // Reset RBAC on user change
        setRoles([]);
        setPermissions([]);
        setLoading(false);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setRoles([]);
        setPermissions([]);
        setRbacLoaded(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchUserSession]);

  // Trigger RBAC load once when user is available and not yet loaded
  useEffect(() => {
    if (user && !rbacLoaded) {
      fetchRBAC();
    }
  }, [user, rbacLoaded, fetchRBAC]);

  // Permission checking functions
  const hasRole = useCallback((roleName: string): boolean => {
    // Check RBAC roles table first
    if (roles.some(role => role.name === roleName.toLowerCase())) return true;
    // Fallback: check user_metadata.role (synced from profiles.role by Supabase)
    if (user?.user_metadata?.role === roleName.toLowerCase()) return true;
    return false;
  }, [roles, user]);

  const hasPermission = useCallback((permissionName: string): boolean => {
    return permissions.some(perm => perm.name === permissionName);
  }, [permissions]);

  const hasAnyPermission = useCallback((permissionNames: string[]): boolean => {
    return permissionNames.some(name => permissions.some(perm => perm.name === name));
  }, [permissions]);

  const hasAllPermissions = useCallback((permissionNames: string[]): boolean => {
    return permissionNames.every(name => permissions.some(perm => perm.name === name));
  }, [permissions]);

  const canAccess = useCallback((resource: string, action: string): boolean => {
    return permissions.some(perm =>
      perm.resource === resource && perm.action === action
    );
  }, [permissions]);

  // refreshPermissions forces RBAC reload
  const refreshPermissions = useCallback(async () => {
    setRbacLoaded(false);
    await fetchRBAC();
  }, [fetchRBAC]);

  // Computed — stable, no side effects during render
  // Fallback: if RBAC tables are empty/missing, check user_metadata.role
  // This keeps ProtectedRoute consistent with AdminPage (which uses profiles.role via AuthProvider)
  const isSuperAdmin = useMemo(
    () => roles.some(role => role.name === 'superadmin'),
    [roles]
  );
  const isAdmin = useMemo(
    () => {
      // RBAC check first
      if (roles.some(role => role.name === 'admin') || isSuperAdmin) return true;
      // Fallback to user_metadata.role for backward compatibility with profiles.role
      if (user?.user_metadata?.role === 'admin') return true;
      return false;
    },
    [roles, isSuperAdmin, user]
  );

  return {
    user,
    loading,
    roles,
    permissions,
    isSuperAdmin,
    isAdmin,
    hasRole,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccess,
    refreshPermissions,
  };
}

// Hook for checking specific permissions
export function usePermission(permissionName: string): boolean {
  const { hasPermission, loading } = useAuth();
  return !loading && hasPermission(permissionName);
}

// Hook for checking resource access
export function useCanAccess(resource: string, action: string): boolean {
  const { canAccess, loading } = useAuth();
  return !loading && canAccess(resource, action);
}
