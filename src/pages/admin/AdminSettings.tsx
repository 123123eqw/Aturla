import { useAuth } from '@/hooks/useAuth';
import { AdminGuard } from '@/components/PermissionGuard';
import { Settings, Save } from 'lucide-react';
import { useState } from 'react';

export default function AdminSettings() {
  const { isAdmin } = useAuth();
  const [saving, setSaving] = useState(false);

  return (
    <AdminGuard
      fallback={
        <div className="flex items-center justify-center h-64">
          <p className="text-red-500">Admin access required</p>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="w-6 h-6" />
            System Settings
          </h1>
          <button 
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg"
            onClick={() => setSaving(true)}
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>
        </div>

        <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground">
          Settings management coming soon...
        </div>
      </div>
    </AdminGuard>
  );
}
