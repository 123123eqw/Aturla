import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';

/**
 * UpdatePrompt — Shows a non-intrusive toast when a new version is available.
 * User taps to refresh. Does NOT auto-reload (safe for mid-transaction).
 */
export function UpdatePrompt() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SW_UPDATED') {
        setUpdateReady(true);
      }
    };

    const handleControllerChange = () => {
      setUpdateReady(true);
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  useEffect(() => {
    if (!updateReady) return;

    // Prevent showing multiple times per session
    const key = 'zuxop_update_toast_shown';
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');

    toast('Versi baru tersedia', {
      description: 'Tap untuk memperbarui halaman',
      duration: Infinity,
      icon: <RefreshCw className="h-4 w-4 text-primary animate-spin" />,
      action: {
        label: 'Refresh',
        onClick: () => window.location.reload(),
      },
      position: 'bottom-center',
    });
  }, [updateReady]);

  return null;
}

export default UpdatePrompt;
