import { useState, useEffect, useCallback } from 'react';

interface NetworkStatus {
  isOnline: boolean;
  isRecovering: boolean;
  lastError: Error | null;
  retry: () => void;
}

export function useNetworkStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isRecovering, setIsRecovering] = useState(false);
  const [lastError, setLastError] = useState<Error | null>(null);

  const retry = useCallback(() => {
    setIsRecovering(true);
    setLastError(null);
    
    // Simulate recovery check
    setTimeout(() => {
      setIsRecovering(false);
      if (navigator.onLine) {
        window.location.reload();
      }
    }, 1000);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastError(null);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setLastError(new Error('Koneksi internet terputus'));
    };

    const handleError = (event: ErrorEvent) => {
      if (event.message?.includes('network') || event.message?.includes('fetch')) {
        setLastError(new Error('Gagal memuat data. Periksa koneksi internet Anda.'));
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('error', handleError);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('error', handleError);
    };
  }, []);

  return { isOnline, isRecovering, lastError, retry };
}

export default useNetworkStatus;
