import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '@/features/auth';
import { useTranslation } from 'react-i18next';
import {
  User,
  Mail,
  Phone,
  Save,
  Loader2,
  CheckCircle,
  Calendar,
} from 'lucide-react';
import { toast } from 'sonner';

export default function DashboardProfile() {
  const { user, profile, updateProfile } = useAuth();
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error(t('dashboardProfile.nameRequired'));
      return;
    }

    setSaving(true);

    try {
      const { error } = await updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
      });

      if (error) {
        toast.error(t('dashboardProfile.saveFailed'));
      } else {
        toast.success(t('dashboardProfile.saveSuccess'));
      }
    } catch (error) {
      console.error('Save error:', error);
      toast.error(t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t('dashboardProfile.title')} | Zuxop Store</title>
        <meta name="description" content={t('dashboardProfile.metaDescription')} />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('dashboard.profile')}</h1>
        <p className="text-slate-600 dark:text-slate-400">
          {t('dashboardProfile.manageProfile')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-center">
            <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-white text-3xl font-bold">
              {profile?.name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {profile?.name || 'User'}
            </h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
                <Calendar className="w-4 h-4" />
                <span>
                  {t('dashboardProfile.joined')}{' '}
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString('id-ID', {
                        month: 'long',
                        year: 'numeric',
                      })
                    : 'N/A'}
                </span>
              </div>
            </div>

            {profile?.role === 'admin' && (
              <div className="mt-3">
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                  Admin
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Edit Form */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
              {t('dashboardProfile.editProfile')}
            </h3>

            <div className="space-y-5">
              {/* Email (Read-only) */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {t('dashboardProfile.emailReadonly')}
                </p>
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  {t('auth.name')}
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('dashboardProfile.namePlaceholder')}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  {t('auth.phone')}
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                </div>
              </div>

              {/* Save Button */}
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center justify-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {t('dashboardProfile.saving')}
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    {t('dashboardProfile.saveChanges')}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Account Info */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mt-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              {t('dashboardProfile.accountInfo')}
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">{t('dashboardProfile.accountStatus')}</span>
                <span className="flex items-center gap-1 text-green-600">
                  <CheckCircle className="w-4 h-4" />
                  {t('dashboardProfile.active')}
                </span>
              </div>

              <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">{t('dashboard.lastLogin')}</span>
                <span className="text-slate-900 dark:text-white">
                  {user?.last_sign_in_at
                    ? new Date(user.last_sign_in_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '-'}
                </span>
              </div>

              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-400">{t('dashboardProfile.provider')}</span>
                <span className="text-slate-900 dark:text-white capitalize">
                  {user?.app_metadata?.provider || 'Email'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
