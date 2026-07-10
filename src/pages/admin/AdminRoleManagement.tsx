import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useRoleManagement } from '@/hooks/useRoleManagement';
import { useUserManagement } from '@/hooks/useUserManagement';
import { SuperAdminGuard } from '@/components/PermissionGuard';
import {
  Shield,
  Users,
  Key,
  Plus,
  Trash2,
  Edit2,
  Search,
  Check,
  X,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface RoleWithPermissions {
  id: string;
  name: string;
  description: string;
  is_system_role: boolean;
  permissions: string[];
}

export default function AdminRoleManagement() {
  const { isSuperAdmin } = useAuth();
  const {
    roles,
    permissions,
    loading,
    createRole,
    updateRole,
    deleteRole,
    updateRolePermissions,
  } = useRoleManagement();

  const [activeTab, setActiveTab] = useState<'roles' | 'permissions' | 'assign'>('roles');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RoleWithPermissions | null>(null);
  const [expandedRoles, setExpandedRoles] = useState<Set<string>>(new Set());

  // Form states
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const toggleRoleExpansion = (roleId: string) => {
    setExpandedRoles(prev => {
      const next = new Set(prev);
      if (next.has(roleId)) {
        next.delete(roleId);
      } else {
        next.add(roleId);
      }
      return next;
    });
  };

  const handleCreateRole = async () => {
    if (!newRoleName.trim()) return;

    const role = await createRole({
      name: newRoleName.toLowerCase().replace(/\s+/g, '_'),
      description: newRoleDescription,
      is_system_role: false,
    });

    if (role) {
      await updateRolePermissions(role.id, selectedPermissions);
      setShowCreateModal(false);
      resetForm();
    }
  };

  const handleUpdateRole = async () => {
    if (!selectedRole) return;

    await updateRole(selectedRole.id, {
      description: newRoleDescription,
    });
    await updateRolePermissions(selectedRole.id, selectedPermissions);
    setShowEditModal(false);
    resetForm();
  };

  const handleDeleteRole = async (roleId: string, isSystem: boolean) => {
    if (isSystem) {
      alert('System roles cannot be deleted');
      return;
    }

    if (confirm('Are you sure you want to delete this role?')) {
      await deleteRole(roleId);
    }
  };

  const openEditModal = (role: any) => {
    setSelectedRole(role);
    setNewRoleDescription(role.description || '');
    setSelectedPermissions(role.permissions || []);
    setShowEditModal(true);
  };

  const resetForm = () => {
    setNewRoleName('');
    setNewRoleDescription('');
    setSelectedPermissions([]);
    setSelectedRole(null);
  };

  // Group permissions by resource
  const permissionsByResource = permissions.reduce((acc, perm) => {
    if (!acc[perm.resource]) {
      acc[perm.resource] = [];
    }
    acc[perm.resource].push(perm);
    return acc;
  }, {} as Record<string, typeof permissions>);

  return (
    <SuperAdminGuard
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
          <div className="text-center max-w-md">
            <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-red-600 mb-4">Superadmin Access Required</h1>
            <p className="text-gray-600">
              Only superadmins can manage roles and permissions.
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-6 h-6 text-primary" />
              Role Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage user roles and permissions (Superadmin only)
            </p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Role
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 dark:border-slate-700">
          {[
            { id: 'roles', label: 'Roles', icon: Shield },
            { id: 'permissions', label: 'Permissions', icon: Key },
            { id: 'assign', label: 'Assign Roles', icon: Users },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Roles Tab */}
        {activeTab === 'roles' && (
          <div className="space-y-4">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              roles.map((role) => (
                <div
                  key={role.id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <div className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Shield className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                          {role.name}
                          {role.is_system_role && (
                            <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                              System
                            </span>
                          )}
                        </h3>
                        <p className="text-sm text-slate-500">{role.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleRoleExpansion(role.id)}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        {expandedRoles.has(role.id) ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => openEditModal(role)}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                        disabled={role.is_system_role}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteRole(role.id, role.is_system_role)}
                        className="p-2 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 rounded-lg transition-colors"
                        disabled={role.is_system_role}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {expandedRoles.has(role.id) && (
                    <div className="border-t border-slate-200 dark:border-slate-800 p-4">
                      <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                        Permissions
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {role.permissions?.map((permId) => {
                          const perm = permissions.find((p) => p.id === permId);
                          return perm ? (
                            <span
                              key={permId}
                              className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-1 rounded"
                            >
                              {perm.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Permissions Tab */}
        {activeTab === 'permissions' && (
          <div className="space-y-6">
            {Object.entries(permissionsByResource).map(([resource, perms]) => (
              <div
                key={resource}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
              >
                <h3 className="font-semibold text-slate-900 dark:text-white capitalize mb-3">
                  {resource}
                </h3>
                <div className="space-y-2">
                  {perms.map((perm) => (
                    <div
                      key={perm.id}
                      className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800 rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-sm text-slate-900 dark:text-white">
                          {perm.name}
                        </p>
                        <p className="text-xs text-slate-500">{perm.description}</p>
                      </div>
                      <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
                        {perm.action}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Assign Roles Tab */}
        {activeTab === 'assign' && <UserRoleAssignment />}

        {/* Create Role Modal */}
        {showCreateModal && (
          <RoleModal
            title="Create New Role"
            roleName={newRoleName}
            setRoleName={setNewRoleName}
            roleDescription={newRoleDescription}
            setRoleDescription={setNewRoleDescription}
            selectedPermissions={selectedPermissions}
            setSelectedPermissions={setSelectedPermissions}
            permissionsByResource={permissionsByResource}
            onSave={handleCreateRole}
            onCancel={() => {
              setShowCreateModal(false);
              resetForm();
            }}
          />
        )}

        {/* Edit Role Modal */}
        {showEditModal && selectedRole && (
          <RoleModal
            title="Edit Role"
            roleName={selectedRole.name}
            setRoleName={() => {}}
            roleDescription={newRoleDescription}
            setRoleDescription={setNewRoleDescription}
            selectedPermissions={selectedPermissions}
            setSelectedPermissions={setSelectedPermissions}
            permissionsByResource={permissionsByResource}
            onSave={handleUpdateRole}
            onCancel={() => {
              setShowEditModal(false);
              resetForm();
            }}
            isEditing
          />
        )}
      </div>
    </SuperAdminGuard>
  );
}

// Sub-component for role modal
function RoleModal({
  title,
  roleName,
  setRoleName,
  roleDescription,
  setRoleDescription,
  selectedPermissions,
  setSelectedPermissions,
  permissionsByResource,
  onSave,
  onCancel,
  isEditing = false,
}: {
  title: string;
  roleName: string;
  setRoleName: (value: string) => void;
  roleDescription: string;
  setRoleDescription: (value: string) => void;
  selectedPermissions: string[];
  setSelectedPermissions: React.Dispatch<React.SetStateAction<string[]>>;
  permissionsByResource: Record<string, any[]>;
  onSave: () => void;
  onCancel: () => void;
  isEditing?: boolean;
}) {
  const togglePermission = (permId: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Role Name */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Role Name
            </label>
            <input
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              disabled={isEditing}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:bg-slate-100"
              placeholder="e.g., content_manager"
            />
          </div>

          {/* Role Description */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Description
            </label>
            <textarea
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              rows={2}
              placeholder="Describe this role's responsibilities..."
            />
          </div>

          {/* Permissions */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
              Permissions
            </label>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {Object.entries(permissionsByResource).map(([resource, perms]) => (
                <div key={resource} className="border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                  <h4 className="font-medium text-slate-900 dark:text-white capitalize mb-2">
                    {resource}
                  </h4>
                  <div className="space-y-2">
                    {perms.map((perm) => (
                      <label
                        key={perm.id}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissions.includes(perm.id)}
                          onChange={() => togglePermission(perm.id)}
                          className="rounded border-slate-300 text-primary focus:ring-primary"
                        />
                        <span className="text-sm text-slate-700 dark:text-slate-300">
                          {perm.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
          >
            Save Role
          </button>
        </div>
      </div>
    </div>
  );
}

// Sub-component for user role assignment
function UserRoleAssignment() {
  const { users, loading, searchUsers } = useUserManagement();
  const { roles, assignRole, removeRole } = useRoleManagement();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userRoles, setUserRoles] = useState<any[]>([]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    const results = await searchUsers(searchQuery);
    setSearchResults(results);
  };

  const loadUserRoles = async (userId: string) => {
    const { data } = await supabase
      .from('user_roles')
      .select('*, role:role_id(*)')
      .eq('user_id', userId);
    setUserRoles(data || []);
  };

  const handleAssignRole = async (roleId: string) => {
    if (!selectedUser) return;
    const success = await assignRole(selectedUser.id, roleId);
    if (success) {
      await loadUserRoles(selectedUser.id);
    }
  };

  const handleRemoveRole = async (userRoleId: string) => {
    const success = await removeRole(userRoleId);
    if (success && selectedUser) {
      await loadUserRoles(selectedUser.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Users */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search users by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <button
          onClick={handleSearch}
          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
        >
          Search
        </button>
      </div>

      {/* Search Results */}
      {searchResults.length > 0 && !selectedUser && (
        <div className="space-y-2">
          <h3 className="font-medium text-slate-900 dark:text-white">Search Results</h3>
          {searchResults.map((user) => (
            <button
              key={user.id}
              onClick={() => {
                setSelectedUser(user);
                loadUserRoles(user.id);
              }}
              className="w-full flex items-center gap-3 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-primary transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                {user.name?.charAt(0).toUpperCase() || '?'}
              </div>
              <div className="text-left">
                <p className="font-medium text-slate-900 dark:text-white">{user.name}</p>
                <p className="text-sm text-slate-500">{user.email}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Selected User */}
      {selectedUser && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                {selectedUser.name?.charAt(0).toUpperCase() || '?'}
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  {selectedUser.name}
                </h3>
                <p className="text-sm text-slate-500">{selectedUser.email}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedUser(null);
                setUserRoles([]);
              }}
              className="text-sm text-slate-500 hover:text-slate-700"
            >
              Change User
            </button>
          </div>

          {/* Current Roles */}
          <div className="mb-6">
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Current Roles
            </h4>
            <div className="flex flex-wrap gap-2">
              {userRoles.length === 0 ? (
                <p className="text-sm text-slate-500">No roles assigned</p>
              ) : (
                userRoles.map((userRole) => (
                  <span
                    key={userRole.id}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary rounded-full text-sm"
                  >
                    {userRole.role.name}
                    <button
                      onClick={() => handleRemoveRole(userRole.id)}
                      className="hover:text-red-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Assign New Role */}
          <div>
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Assign New Role
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {roles
                .filter((role) => !userRoles.some((ur) => ur.role_id === role.id))
                .map((role) => (
                  <button
                    key={role.id}
                    onClick={() => handleAssignRole(role.id)}
                    className="flex items-center gap-2 p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-primary hover:bg-primary/5 transition-colors text-left"
                  >
                    <Plus className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="text-sm text-slate-700 dark:text-slate-300 truncate">
                      {role.name}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
