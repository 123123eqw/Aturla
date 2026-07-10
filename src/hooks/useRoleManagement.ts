import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useToastNotification } from './useToastNotification';

export interface Role {
  id: string;
  name: string;
  description: string;
  is_system_role: boolean;
  created_at: string;
  updated_at: string;
  permissions?: string[];
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description: string;
  created_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role_id: string;
  role: Role;
  assigned_by: string;
  created_at: string;
}

interface UseRoleManagementReturn {
  roles: Role[];
  permissions: Permission[];
  loading: boolean;
  error: string | null;
  fetchRoles: () => Promise<void>;
  fetchPermissions: () => Promise<void>;
  assignRole: (userId: string, roleId: string) => Promise<boolean>;
  removeRole: (userRoleId: string) => Promise<boolean>;
  createRole: (role: Omit<Role, 'id' | 'created_at' | 'updated_at'>) => Promise<Role | null>;
  updateRole: (id: string, updates: Partial<Role>) => Promise<boolean>;
  deleteRole: (id: string) => Promise<boolean>;
  updateRolePermissions: (roleId: string, permissionIds: string[]) => Promise<boolean>;
  getUserRoles: (userId: string) => Promise<UserRole[]>;
}

export function useRoleManagement(): UseRoleManagementReturn {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showSuccess, showError } = useToastNotification();

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('roles')
        .select('*')
        .order('name');

      if (fetchError) throw fetchError;
      setRoles(data || []);
    } catch (err: any) {
      setError(err.message);
      showError('Gagal memuat roles');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const fetchPermissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('permissions')
        .select('*')
        .order('resource, action');

      if (fetchError) throw fetchError;
      setPermissions(data || []);
    } catch (err: any) {
      setError(err.message);
      showError('Gagal memuat permissions');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const assignRole = useCallback(async (userId: string, roleId: string): Promise<boolean> => {
    try {
      const { error: assignError } = await supabase
        .from('user_roles')
        .insert({
          user_id: userId,
          role_id: roleId,
        });

      if (assignError) throw assignError;
      showSuccess('Role berhasil ditambahkan');
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal menambahkan role');
      return false;
    }
  }, [showSuccess, showError]);

  const removeRole = useCallback(async (userRoleId: string): Promise<boolean> => {
    try {
      const { error: deleteError } = await supabase
        .from('user_roles')
        .delete()
        .eq('id', userRoleId);

      if (deleteError) throw deleteError;
      showSuccess('Role berhasil dihapus');
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus role');
      return false;
    }
  }, [showSuccess, showError]);

  const createRole = useCallback(async (
    role: Omit<Role, 'id' | 'created_at' | 'updated_at'>
  ): Promise<Role | null> => {
    try {
      const { data, error: createError } = await supabase
        .from('roles')
        .insert(role)
        .select()
        .single();

      if (createError) throw createError;
      showSuccess('Role berhasil dibuat');
      await fetchRoles();
      return data;
    } catch (err: any) {
      showError(err.message || 'Gagal membuat role');
      return null;
    }
  }, [fetchRoles, showSuccess, showError]);

  const updateRole = useCallback(async (id: string, updates: Partial<Role>): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('roles')
        .update(updates)
        .eq('id', id);

      if (updateError) throw updateError;
      showSuccess('Role berhasil diupdate');
      await fetchRoles();
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal mengupdate role');
      return false;
    }
  }, [fetchRoles, showSuccess, showError]);

  const deleteRole = useCallback(async (id: string): Promise<boolean> => {
    try {
      const { error: deleteError } = await supabase
        .from('roles')
        .delete()
        .eq('id', id);

      if (deleteError) throw deleteError;
      showSuccess('Role berhasil dihapus');
      await fetchRoles();
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus role');
      return false;
    }
  }, [fetchRoles, showSuccess, showError]);

  const updateRolePermissions = useCallback(async (
    roleId: string,
    permissionIds: string[]
  ): Promise<boolean> => {
    try {
      // Delete existing permissions for this role
      await supabase
        .from('role_permissions')
        .delete()
        .eq('role_id', roleId);

      // Insert new permissions
      if (permissionIds.length > 0) {
        const inserts = permissionIds.map(permissionId => ({
          role_id: roleId,
          permission_id: permissionId,
        }));

        const { error: insertError } = await supabase
          .from('role_permissions')
          .insert(inserts);

        if (insertError) throw insertError;
      }

      showSuccess('Permissions berhasil diupdate');
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal mengupdate permissions');
      return false;
    }
  }, [showSuccess, showError]);

  const getUserRoles = useCallback(async (userId: string): Promise<UserRole[]> => {
    try {
      const { data, error: fetchError } = await supabase
        .from('user_roles')
        .select(`
          *,
          role:role_id (*)
        `)
        .eq('user_id', userId);

      if (fetchError) throw fetchError;
      return data || [];
    } catch (err: any) {
      showError('Gagal memuat user roles');
      return [];
    }
  }, [showError]);

  // Initial fetch
  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, [fetchRoles, fetchPermissions]);

  return {
    roles,
    permissions,
    loading,
    error,
    fetchRoles,
    fetchPermissions,
    assignRole,
    removeRole,
    createRole,
    updateRole,
    deleteRole,
    updateRolePermissions,
    getUserRoles,
  };
}
