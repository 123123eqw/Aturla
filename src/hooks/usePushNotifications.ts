import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

// VAPID public key from env
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

export interface PushSubscriptionData {
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string;
  platform: string;
}

export interface PushNotificationState {
  isSupported: boolean;
  permission: NotificationPermission | 'default';
  subscription: PushSubscription | null;
  isSubscribed: boolean;
  isLoading: boolean;
  error: string | null;
}

/**
 * Convert base64 string to Uint8Array for VAPID key
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Detect platform from user agent
 */
function detectPlatform(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/windows/.test(ua)) return 'windows';
  if (/macintosh|mac os x/.test(ua)) return 'macos';
  if (/linux/.test(ua)) return 'linux';
  return 'unknown';
}

/**
 * Hook for managing Web Push Notifications
 * 
 * Features:
 * - Subscribe/unsubscribe from push notifications
 * - Track permission status
 * - Save subscription to database
 * - Handle subscription changes
 */
export function usePushNotifications(userId: string | undefined) {
  const [state, setState] = useState<PushNotificationState>({
    isSupported: false,
    permission: 'default',
    subscription: null,
    isSubscribed: false,
    isLoading: true,
    error: null
  });

  const serviceWorkerRef = useRef<ServiceWorkerRegistration | null>(null);

  // Check if push is supported
  useEffect(() => {
    const checkSupport = () => {
      const supported = 
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window;

      setState(prev => ({
        ...prev,
        isSupported: supported,
        permission: supported ? Notification.permission : 'default'
      }));

      return supported;
    };

    checkSupport();
  }, []);

  // Register service worker and check existing subscription
  useEffect(() => {
    if (!state.isSupported || !userId) return;

    let isMounted = true;

    const init = async () => {
      try {
        // Get existing service worker registration from usePWA
        const registration = await navigator.serviceWorker.ready;
        
        if (!isMounted) return;
        serviceWorkerRef.current = registration;

        // Wait for service worker to be ready
        await navigator.serviceWorker.ready;

        // Check existing subscription
        const existingSub = await registration.pushManager.getSubscription();
        
        if (!isMounted) return;

        if (existingSub) {
          setState(prev => ({
            ...prev,
            subscription: existingSub,
            isSubscribed: true,
            permission: Notification.permission,
            isLoading: false
          }));
          
          // Sync with database
          await syncSubscriptionToDatabase(existingSub);
        } else {
          setState(prev => ({
            ...prev,
            isLoading: false
          }));
        }
      } catch (error) {
        if (isMounted) {
          setState(prev => ({
            ...prev,
            error: 'Gagal menginisialisasi push notification',
            isLoading: false
          }));
        }
      }
    };

    init();

    return () => {
      isMounted = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isSupported, userId]);

  // Listen for messages from service worker
  useEffect(() => {
    if (!state.isSupported) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PUSH_SUBSCRIPTION_CHANGE') {
        if (event.data.newSubscription) {
          syncSubscriptionToDatabase(event.data.newSubscription);
        }
      }
      
      if (event.data?.type === 'NOTIFICATION_CLICK') {
        if (event.data.url) {
          window.location.href = event.data.url;
        }
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isSupported]);

  /**
   * Sync subscription data to database
   */
  const syncSubscriptionToDatabase = async (sub: PushSubscription) => {
    if (!userId) return;

    try {
      // Extract subscription data
      const subJson = sub.toJSON();
      const keys = subJson.keys || {};

      const subscriptionData = {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: navigator.userAgent,
        platform: detectPlatform(),
        updated_at: new Date().toISOString()
      };

      // Upsert to database
      const { error } = await supabase
        .from('push_subscriptions')
        .upsert(subscriptionData, {
          onConflict: 'endpoint'
        });

      // Silently handle errors
    } catch (error) {
      // Silently handle error
    }
  };

  /**
   * Delete subscription from database
   */
  const deleteSubscriptionFromDatabase = async (endpoint: string) => {
    try {
      const { error } = await supabase
        .from('push_subscriptions')
        .delete()
        .eq('endpoint', endpoint);

      // Silently handle errors
    } catch (error) {
      // Silently handle error
    }
  };

  /**
   * Request notification permission
   */
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!state.isSupported) {
      toast.error('Browser tidak mendukung push notification');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      
      setState(prev => ({
        ...prev,
        permission
      }));

      if (permission === 'granted') {
        return true;
      } else if (permission === 'denied') {
        toast.error('Izin notifikasi ditolak. Silakan aktifkan di pengaturan browser.');
        return false;
      }
      return false;
    } catch (error) {
      toast.error('Gagal meminta izin notifikasi');
      return false;
    }
  }, [state.isSupported]);

  /**
   * Subscribe to push notifications
   */
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!state.isSupported || !userId) {
      toast.error('Push notification tidak tersedia');
      return false;
    }

    if (!VAPID_PUBLIC_KEY) {
      toast.error('VAPID public key tidak dikonfigurasi');
      return false;
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // First request permission
      const hasPermission = await requestPermission();
      if (!hasPermission) {
        setState(prev => ({ ...prev, isLoading: false }));
        return false;
      }

      // Subscribe to push
      const registration = serviceWorkerRef.current;
      if (!registration) {
        throw new Error('Service Worker tidak terdaftar');
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });

      // Save to database
      await syncSubscriptionToDatabase(subscription);

      setState(prev => ({
        ...prev,
        subscription,
        isSubscribed: true,
        isLoading: false
      }));

      toast.success('Notifikasi push berhasil diaktifkan!');
      return true;
    } catch (error) {
      let errorMessage = 'Gagal mengaktifkan push notification';
      if (error instanceof Error) {
        if (error.message.includes('permission')) {
          errorMessage = 'Izin notifikasi diperlukan';
        } else if (error.message.includes('network')) {
          errorMessage = 'Koneksi bermasalah, silakan coba lagi';
        }
      }

      setState(prev => ({
        ...prev,
        error: errorMessage,
        isLoading: false
      }));

      toast.error(errorMessage);
      return false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isSupported, userId, requestPermission]);

  /**
   * Unsubscribe from push notifications
   */
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!state.subscription) {
      toast.error('Tidak ada subscription aktif');
      return false;
    }

    setState(prev => ({ ...prev, isLoading: true }));

    try {
      // Unsubscribe from push
      const result = await state.subscription.unsubscribe();

      if (result) {
        // Delete from database
        await deleteSubscriptionFromDatabase(state.subscription.endpoint);

        setState(prev => ({
          ...prev,
          subscription: null,
          isSubscribed: false,
          isLoading: false
        }));

        toast.success('Notifikasi push berhasil dinonaktifkan');
        return true;
      } else {
        throw new Error('Unsubscribe failed');
      }
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: 'Gagal menonaktifkan push notification',
        isLoading: false
      }));

      toast.error('Gagal menonaktifkan push notification');
      return false;
    }
  }, [state.subscription]);

  /**
   * Test push notification (send to self)
   */
  const testNotification = useCallback(async (): Promise<boolean> => {
    if (!state.isSubscribed || !state.subscription) {
      toast.error('Push notification belum diaktifkan');
      return false;
    }

    try {
      // Call edge function to send test notification
      const { error } = await supabase.functions.invoke('send-push-notification', {
        body: {
          userId,
          notification: {
            title: 'Test Notifikasi 📱',
            body: 'Selamat! Push notification berjalan dengan baik.',
            url: '/dashboard',
            type: 'test'
          }
        }
      });

      if (error) {
        throw error;
      }

      toast.success('Test notifikasi dikirim!');
      return true;
    } catch (error) {
      toast.error('Gagal mengirim test notifikasi');
      return false;
    }
  }, [state.isSubscribed, state.subscription, userId]);

  return {
    ...state,
    subscribe,
    unsubscribe,
    requestPermission,
    testNotification
  };
}

export default usePushNotifications;
