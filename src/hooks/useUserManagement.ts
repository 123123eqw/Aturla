import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useToastNotification } from './useToastNotification';
import { Profile } from '../types/profile';

interface UserWithRoles extends Profile {
  user_roles?: {
    id: string;
    role_id: string;
    role: {
      id: string;
      name: string;
      description: string;
    };
  }[];
}

interface UseUserManagementReturn {
  users: UserWithRoles[];
  loading: boolean;
  error: string | null;
  totalCount: number;
  fetchUsers: (page?: number, limit?: number, search?: string) => Promise<void>;
  updateUser: (id: string, updates: Partial<Profile>) => Promise<boolean>;
  deleteUser: (id: string) => Promise<boolean>;
  searchUsers: (query: string) => Promise<UserWithRoles[]>;
}

export function useUserManagement(): UseUserManagementReturn {
  const [users, setUsers] = useState<UserWithRoles[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const { showSuccess, showError } = useToastNotification();

  const fetchUsers = useCallback(async (
    page = 1,
    limit = 20,
    search = ''
  ) => {
    setLoading(true);
    setError(null);

    try {
      let query = supabase
        .from('profiles')
        .select(
          `*,
          user_roles(
            id,
            role_id,
            role:role_id(id, name, description)
          )`,
          { count: 'exact' }
        )
        .order('created_at', { ascending: false })
        .range((page - 1) * limit, page * limit - 1);

      if (search) {
        query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
      }

      const { data, error: fetchError, count } = await query;

      if (fetchError) throw fetchError;

      setUsers(data || []);
      setTotalCount(count || 0);
    } catch (err: any) {
      setError(err.message);
      showError('Gagal memuat users');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const updateUser = useCallback(async (
    id: string,
    updates: Partial<Profile>
  ): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', id);

      if (updateError) throw updateError;
      showSuccess('User berhasil diupdate');
      await fetchUsers();
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal mengupdate user');
      return false;
    }
  }, [fetchUsers, showSuccess, showError]);

  const deleteUser = useCallback(async (id: string): Promise<boolean> => {
    try {
      // Delete user roles first
      await supabase.from('user_roles').delete().eq('user_id', id);

      // Delete profile
      await supabase.from('profiles').delete().eq('id', id);

      // Delete auth user (requires admin privileges)
      const { error: authError } = await supabase.auth.admin.deleteUser(id);
      if (authError) throw authError;

      showSuccess('User berhasil dihapus');
      await fetchUsers();
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus user');
      return false;
    }
  }, [fetchUsers, showSuccess, showError]);

  const searchUsers = useCallback(async (query: string): Promise<UserWithRoles[]> => {
    try {
      const { data, error: searchError } = await supabase
        .from('profiles')
        .select(`
          *,
          user_roles(
            id,
            role_id,
            role:role_id(id, name, description)
          )
        `)
        .or(`name.ilike.%${query}%,email.ilike.%${query}%`)
        .limit(20);

      if (searchError) throw searchError;
      return data || [];
    } catch (err: any) {
      showError('Gagal mencari users');
      return [];
    }
  }, [showError]);

  // Initial fetch
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  return {
    users,
    loading,
    error,
    totalCount,
    fetchUsers,
    updateUser,
    deleteUser,
    searchUsers,
  };
}
