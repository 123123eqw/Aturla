import React, { useEffect, useState } from 'react';
import { Bell, BellRing, BellOff, Smartphone, Laptop, Tablet, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { supabase } from '@/lib/supabase';

interface NotificationPreferences {
  push_enabled: boolean;
  order_updates: boolean;
  payment_status: boolean;
  promotions: boolean;
  security_alerts: boolean;
}

interface PushNotificationSettingsProps {
  userId: string;
}

export function PushNotificationSettings({ userId }: PushNotificationSettingsProps) {
  const {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
    testNotification
  } = usePushNotifications(userId);

  const [preferences, setPreferences] = useState<NotificationPreferences>({
    push_enabled: false,
    order_updates: true,
    payment_status: true,
    promotions: false,
    security_alerts: true
  });
  const [isSaving, setIsSaving] = useState(false);

  // Load preferences from database
  useEffect(() => {
    const loadPreferences = async () => {
      const { data } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (data) {
        setPreferences({
          push_enabled: data.push_enabled || false,
          order_updates: data.order_updates ?? true,
          payment_status: data.payment_status ?? true,
          promotions: data.promotions || false,
          security_alerts: data.security_alerts ?? true
        });
      }
    };

    loadPreferences();
  }, [userId]);

  // Save preferences to database
  const savePreferences = async (newPreferences: Partial<NotificationPreferences>) => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('notification_preferences')
        .upsert({
          user_id: userId,
          ...preferences,
          ...newPreferences,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      setPreferences(prev => ({ ...prev, ...newPreferences }));
      toast.success('Pengaturan notifikasi disimpan');
    } catch (error) {
      console.error('Error saving preferences:', error);
      toast.error('Gagal menyimpan pengaturan');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle main toggle
  const handlePushToggle = async (enabled: boolean) => {
    if (enabled) {
      const success = await subscribe();
      if (success) {
        await savePreferences({ push_enabled: true });
      }
    } else {
      const success = await unsubscribe();
      if (success) {
        await savePreferences({ push_enabled: false });
      }
    }
  };

  // Handle preference toggle
  const handlePreferenceToggle = async (key: keyof NotificationPreferences) => {
    const newValue = !preferences[key];
    await savePreferences({ [key]: newValue });
  };

  // Get device icon
  const getDeviceIcon = () => {
    const ua = navigator.userAgent.toLowerCase();
    if (/android/.test(ua)) return <Smartphone className="h-5 w-5" />;
    if (/iphone|ipad|ipod/.test(ua)) return <Tablet className="h-5 w-5" />;
    return <Laptop className="h-5 w-5" />;
  };

  // Get status badge
  const getStatusBadge = () => {
    if (!isSupported) {
      return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" />
          Tidak Didukung
        </Badge>
      );
    }

    if (permission === 'denied') {
      return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <BellOff className="h-3 w-3" />
          Diblokir
        </Badge>
      );
    }

    if (isSubscribed) {
      return (
        <Badge variant="default" className="bg-green-600 flex items-center gap-1">
          <BellRing className="h-3 w-3" />
          Aktif
        </Badge>
      );
    }

    return (
      <Badge variant="secondary" className="flex items-center gap-1">
        <BellOff className="h-3 w-3" />
        Nonaktif
      </Badge>
    );
  };

  // Permission denied helper
  const showPermissionHelp = () => {
    toast.info(
      <div className="space-y-2">
        <p className="font-semibold">Cara Mengaktifkan Notifikasi:</p>
        <ol className="list-decimal list-inside text-sm space-y-1">
          <li>Klik ikon gembok/gembok di address bar</li>
          <li>Cari "Notifikasi" atau "Notifications"</li>
          <li>Ubah dari "Blokir" ke "Izinkan"</li>
          <li>Refresh halaman ini</li>
        </ol>
      </div>,
      { duration: 10000 }
    );
  };

  if (!isSupported) {
    return (
      <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
            Notifikasi Tidak Didukung
          </CardTitle>
          <CardDescription>
            Browser Anda tidak mendukung push notification. 
            Gunakan Chrome, Edge, Firefox, atau Safari terbaru.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifikasi Push
            </CardTitle>
            <CardDescription>
              Terima notifikasi langsung di perangkat Anda, bahkan saat browser tertutup.
            </CardDescription>
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Main Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              {getDeviceIcon()}
            </div>
            <div>
              <Label htmlFor="push-toggle" className="font-medium cursor-pointer">
                {isSubscribed ? 'Notifikasi Aktif' : 'Aktifkan Notifikasi'}
              </Label>
              <p className="text-sm text-muted-foreground">
                {isSubscribed 
                  ? 'Anda akan menerima notifikasi di perangkat ini'
                  : 'Klik untuk mengaktifkan push notification'
                }
              </p>
            </div>
          </div>
          <Switch
            id="push-toggle"
            checked={isSubscribed}
            onCheckedChange={handlePushToggle}
            disabled={isLoading || permission === 'denied'}
          />
        </div>

        {/* Permission Denied Warning */}
        {permission === 'denied' && (
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-red-800 dark:text-red-200">
                  Izin Notifikasi Diblokir
                </p>
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                  Anda telah memblokir notifikasi untuk situs ini. 
                  Aktifkan di pengaturan browser untuk menggunakan fitur ini.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={showPermissionHelp}
                >
                  Lihat Cara Mengaktifkan
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* PWA Install Hint */}
        {!isSubscribed && permission !== 'denied' && (
          <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <p className="font-medium text-blue-800 dark:text-blue-200">
                  Tips: Install Aplikasi untuk Notifikasi Terbaik
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  Install Zuxop sebagai aplikasi (Add to Home Screen) agar notifikasi 
                  tetap masuk meski browser tertutup total.
                </p>
              </div>
            </div>
          </div>
        )}

        <Separator />

        {/* Notification Types */}
        <div className="space-y-4">
          <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
            Jenis Notifikasi
          </h4>

          <div className="space-y-3">
            {/* Order Updates */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Update Pesanan</Label>
                <p className="text-sm text-muted-foreground">
                  Status pesanan, pengiriman akun, dll
                </p>
              </div>
              <Switch
                checked={preferences.order_updates}
                onCheckedChange={() => handlePreferenceToggle('order_updates')}
                disabled={!isSubscribed || isSaving}
              />
            </div>

            {/* Payment Status */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Status Pembayaran</Label>
                <p className="text-sm text-muted-foreground">
                  Pembayaran berhasil, gagal, atau expired
                </p>
              </div>
              <Switch
                checked={preferences.payment_status}
                onCheckedChange={() => handlePreferenceToggle('payment_status')}
                disabled={!isSubscribed || isSaving}
              />
            </div>

            {/* Promotions */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Promo & Penawaran</Label>
                <p className="text-sm text-muted-foreground">
                  Diskon, promo khusus, dan info menarik
                </p>
              </div>
              <Switch
                checked={preferences.promotions}
                onCheckedChange={() => handlePreferenceToggle('promotions')}
                disabled={!isSubscribed || isSaving}
              />
            </div>

            {/* Security Alerts */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Keamanan Akun</Label>
                <p className="text-sm text-muted-foreground">
                  Login baru, perubahan password, dll
                </p>
              </div>
              <Switch
                checked={preferences.security_alerts}
                onCheckedChange={() => handlePreferenceToggle('security_alerts')}
                disabled={!isSubscribed || isSaving}
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Test Section */}
        {isSubscribed && (
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={testNotification}
              className="flex items-center gap-2"
            >
              <BellRing className="h-4 w-4" />
              Kirim Test Notifikasi
            </Button>
            <p className="text-sm text-muted-foreground">
              Kirim notifikasi test ke perangkat ini
            </p>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200">
            <p className="text-sm text-red-600 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default PushNotificationSettings;
