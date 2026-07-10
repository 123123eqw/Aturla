import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { StoreSettings } from '@/shared/types';
import { DEFAULT_SETTINGS } from '@/shared/constants';

interface SettingsState {
  settings: StoreSettings;
  updateSettings: (settings: Partial<StoreSettings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      
      updateSettings: (newSettings) => {
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        }));
      },
    }),
    {
      name: 'zuxop-settings',
    }
  )
);
