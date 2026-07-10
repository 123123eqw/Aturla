import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Settings,
  Save,
  Loader2,
  Coins,
  Award,
  CreditCard,
  Shield,
  Info,
  CheckCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface SystemSetting {
  id: string;
  key: string;
  value: string;
  value_type: 'string' | 'number' | 'boolean' | 'json';
  description: string;
  category: 'general' | 'coin' | 'affiliate' | 'payment' | 'security';
  is_editable: boolean;
}

export default function AdminSystemSettings() {
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [activeCategory, setActiveCategory] = useState<string>('all');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .order('category', { ascending: true })
        .order('key', { ascending: true });

      if (error) {
        console.error('fetchSettings error:', error);
        if (error.message?.includes('relation "system_settings" does not exist') || 
            error.message?.includes('42P01')) {
          toast.error('System settings table not found. Please run database migrations.');
        } else {
          toast.error('Failed to load settings: ' + error.message);
        }
        setSettings([]);
        return;
      }

      setSettings(data || []);
      // Initialize edited values
      const initialValues: Record<string, string> = {};
      (data || []).forEach((s) => {
        initialValues[s.key] = s.value;
      });
      setEditedValues(initialValues);
    } catch (err: any) {
      console.error('fetchSettings exception:', err);
      toast.error('Failed to load settings: ' + (err?.message || 'Unknown error'));
      setSettings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleValueChange = (key: string, value: string) => {
    setEditedValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (key: string) => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('system_settings')
        .update({ value: editedValues[key], updated_at: new Date().toISOString() })
        .eq('key', key);

      if (error) {
        if (error.message?.includes('relation "system_settings" does not exist') || 
            error.message?.includes('42P01')) {
          toast.error('System settings table not found. Please run database migrations.');
        } else {
          toast.error('Failed to save: ' + error.message);
        }
        return;
      }

      toast.success('Setting saved successfully');
      // Update local state
      setSettings((prev) =>
        prev.map((s) => (s.key === key ? { ...s, value: editedValues[key] } : s))
      );
    } catch (err: any) {
      console.error('handleSave exception:', err);
      toast.error('Failed to save: ' + (err?.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      let hasError = false;

      for (const key of Object.keys(editedValues)) {
        const original = settings.find((s) => s.key === key);
        if (original && original.value !== editedValues[key]) {
          const { error } = await supabase
            .from('system_settings')
            .update({ value: editedValues[key], updated_at: new Date().toISOString() })
            .eq('key', key);

          if (error) {
            console.error(`Error saving ${key}:`, error);
            hasError = true;
          }
        }
      }

      if (hasError) {
        toast.error('Some settings failed to save');
      } else {
        toast.success('All settings saved successfully');
        fetchSettings();
      }
    } finally {
      setSaving(false);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'coin':
        return <Coins className="w-4 h-4" />;
      case 'affiliate':
        return <Award className="w-4 h-4" />;
      case 'payment':
        return <CreditCard className="w-4 h-4" />;
      case 'security':
        return <Shield className="w-4 h-4" />;
      default:
        return <Settings className="w-4 h-4" />;
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'coin':
        return 'ZUX Coin Settings';
      case 'affiliate':
        return 'Affiliate Settings';
      case 'payment':
        return 'Payment Settings';
      case 'security':
        return 'Security Settings';
      default:
        return 'General Settings';
    }
  };

  const filteredSettings =
    activeCategory === 'all'
      ? settings
      : settings.filter((s) => s.category === activeCategory);

  const categories = ['all', ...Array.from(new Set(settings.map((s) => s.category)))];

  const renderInput = (setting: SystemSetting) => {
    const value = editedValues[setting.key] ?? setting.value;

    if (setting.value_type === 'boolean') {
      return (
        <select
          value={value}
          onChange={(e) => handleValueChange(setting.key, e.target.value)}
          disabled={!setting.is_editable || saving}
          className="px-3 py-2 rounded-lg border border-border bg-background text-sm w-full sm:w-48"
        >
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
      );
    }

    if (setting.value_type === 'number') {
      return (
        <input
          type="number"
          value={value}
          onChange={(e) => handleValueChange(setting.key, e.target.value)}
          disabled={!setting.is_editable || saving}
          className="px-3 py-2 rounded-lg border border-border bg-background text-sm w-full sm:w-48"
        />
      );
    }

    return (
      <input
        type="text"
        value={value}
        onChange={(e) => handleValueChange(setting.key, e.target.value)}
        disabled={!setting.is_editable || saving}
        className="px-3 py-2 rounded-lg border border-border bg-background text-sm w-full sm:w-64"
      />
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">System Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure system-wide settings for ZUXPay, ZUX Coin, and Affiliate systems
          </p>
        </div>
        <button
          onClick={handleSaveAll}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Changes
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              activeCategory === cat
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {cat !== 'all' && getCategoryIcon(cat)}
            {cat === 'all' ? 'All Settings' : getCategoryLabel(cat)}
          </button>
        ))}
      </div>

      {/* Settings List */}
      {settings.length === 0 ? (
        <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800 p-8 text-center">
          <Settings className="w-12 h-12 mx-auto mb-4 text-amber-600" />
          <h3 className="text-lg font-semibold text-amber-800 dark:text-amber-400 mb-2">
            System Settings Not Available
          </h3>
          <p className="text-sm text-amber-700 dark:text-amber-300 max-w-md mx-auto">
            The system_settings table is not found or empty. Please run the database migrations to create the required tables.
          </p>
        </div>
      ) : (
      <div className="space-y-6">
        {(activeCategory === 'all'
          ? Array.from(new Set(settings.map((s) => s.category)))
          : [activeCategory]
        ).map((category) => (
          <div key={category} className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/30 flex items-center gap-2">
              {getCategoryIcon(category)}
              <h2 className="font-semibold text-foreground">{getCategoryLabel(category)}</h2>
            </div>
            <div className="divide-y divide-border">
              {settings
                .filter((s) => s.category === category)
                .map((setting) => (
                  <div
                    key={setting.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      !setting.is_editable ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground font-mono text-sm">
                          {setting.key}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            setting.value_type === 'boolean'
                              ? 'bg-purple-100 text-purple-700'
                              : setting.value_type === 'number'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {setting.value_type}
                        </span>
                        {!setting.is_editable && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-gray-100 text-gray-600">
                            Read-only
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{setting.description}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {renderInput(setting)}
                      {setting.is_editable && editedValues[setting.key] !== setting.value && (
                        <button
                          onClick={() => handleSave(setting.key)}
                          disabled={saving}
                          className="px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
                        >
                          {saving ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle className="w-4 h-4" />
                          )}
                          Save
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Info Box */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 p-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h4 className="text-sm font-medium text-blue-800 dark:text-blue-400">
              Important Notes
            </h4>
            <ul className="text-sm text-blue-700 dark:text-blue-300 mt-2 space-y-1 list-disc list-inside">
              <li>Changes take effect immediately for new transactions</li>
              <li>Coin settings affect all future cashback calculations</li>
              <li>Affiliate commission changes apply to new referrals only</li>
              <li>Security settings help prevent abuse and fraud</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
