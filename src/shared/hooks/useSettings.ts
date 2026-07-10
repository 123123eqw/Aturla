import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'

export interface Settings {
  [key: string]: string
}

interface SettingRecord {
  key: string
  value: string
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch all settings
  const fetchSettings = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('settings')
        .select('*')

      if (error) throw error
      
      // Convert array to object
      const settingsObj: Settings = {}
      data?.forEach((setting: SettingRecord) => {
        settingsObj[setting.key] = setting.value
      })
      
      setSettings(settingsObj)
      setError(null)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage)
      toast.error('Failed to fetch settings')
    } finally {
      setLoading(false)
    }
  }

  // Update a single setting
  const updateSetting = async (key: string, value: string) => {
    try {
      const { error } = await supabase
        .from('settings')
        .upsert({ key, value, updated_at: new Date().toISOString() })

      if (error) throw error
      toast.success('Setting updated successfully')
      await fetchSettings()
      return { error: null }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast.error('Failed to update setting')
      return { error: errorMessage }
    }
  }

  // Update multiple settings at once
  const updateSettings = async (updates: Settings) => {
    try {
      const promises = Object.entries(updates).map(([key, value]) =>
        supabase
          .from('settings')
          .upsert({ key, value, updated_at: new Date().toISOString() })
      )

      await Promise.all(promises)
      toast.success('Settings updated successfully')
      await fetchSettings()
      return { error: null }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast.error('Failed to update settings')
      return { error: errorMessage }
    }
  }

  // Get a specific setting
  const getSetting = (key: string, defaultValue: string = '') => {
    return settings[key] || defaultValue
  }

  // Initial fetch only - no realtime needed for settings
  // Settings rarely change and are mostly static
  useEffect(() => {
    fetchSettings()
  }, [])

  return {
    settings,
    loading,
    error,
    fetchSettings,
    updateSetting,
    updateSettings,
    getSetting,
  }
}
