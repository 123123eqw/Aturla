import { useEffect, useState } from 'react';
import { useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { AdminLayout } from '@/features/admin';
import { supabase } from '@/lib/supabase';
import { Loader2 } from 'lucide-react';

// Workspace-only routes accessible to invited members (not full admin)
const WORKSPACE_ROUTES = ['/admin/kanban', '/admin/finance', '/admin/team'];

export default function AdminPage() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMember, setIsMember] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      if (loading) return;
      if (!user) { navigate('/login', { replace: true }); return; }

      // Check admin role first
      if (profile) {
        if (profile.role === 'admin') {
          setIsAdmin(true);
          setIsCheckingAdmin(false);
          return;
        }
      } else {
        // Fetch profile directly
        try {
          const { data } = await supabase.from('profiles').select('role').eq('id', user.id).single();
          if (data?.role === 'admin') {
            setIsAdmin(true);
            refreshProfile();
            setIsCheckingAdmin(false);
            return;
          }
        } catch { /* not admin */ }
      }

      // Not admin — check if invited member
      try {
        const { data: invite } = await supabase
          .from('member_invites')
          .select('permissions')
          .eq('accepted_user_id', user.id)
          .eq('status', 'accepted')
          .single();

        if (invite) {
          setIsMember(true);
          setIsCheckingAdmin(false);
          return;
        }
      } catch { /* not a member */ }

      // No access at all
      navigate('/', { replace: true });
    };

    checkAccess();
  }, [user, profile, loading, navigate, refreshProfile]);

  if (loading || isCheckingAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Memverifikasi akses...</p>
        </div>
      </div>
    );
  }

  if (!user || (!isAdmin && !isMember)) return null;

  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}
