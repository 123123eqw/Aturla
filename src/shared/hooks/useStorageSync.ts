import { useEffect } from 'react';
import { useStore } from '@/store/useStore';

export const useStorageSync = () => {
  const { cart } = useStore();

  useEffect(() => {
    // Listen for storage events from other tabs
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'zuxop-store' && e.newValue) {
        try {
          const newData = JSON.parse(e.newValue);
          // Update store with new data without reload
          useStore.setState(newData.state);
        } catch (error) {
          console.error('Storage sync error:', error);
          // Fallback to reload if parsing fails
          window.location.reload();
        }
      }
    };

    // Add event listener
    window.addEventListener('storage', handleStorageChange);

    // Cleanup
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Listen for custom events for immediate sync
  useEffect(() => {
    const handleCustomStorageChange = (e: CustomEvent) => {
      if (e.detail?.type === 'zuxop-store-update') {
        try {
          const newData = e.detail.data;
          // Update store with new data without reload
          useStore.setState(newData);
        } catch (error) {
          console.error('Custom storage sync error:', error);
        }
      }
    };

    window.addEventListener('zuxop-store-update', handleCustomStorageChange as EventListener);

    return () => {
      window.removeEventListener('zuxop-store-update', handleCustomStorageChange as EventListener);
    };
  }, []);
};
