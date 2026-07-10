/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getSessionWithLock, clearAuthCache } from '@/lib/supabase-lock';

export interface Profile {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'user';
  avatar_url: string | null;
  phone: string | null;
  created_at?: string;
  updated_at?: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string, captchaToken?: string) => Promise<{ error: unknown }>;
  signUp: (email: string, password: string, name: string, phone: string, captchaToken?: string) => Promise<{ error: unknown }>;
  signInWithGoogle: () => Promise<{ error: unknown }>;
  signOut: () => Promise<void>;
  updateProfile: (data: Partial<Profile>) => Promise<{ error: unknown }>;
  refreshProfile: () => Promise<void>;
  isAdmin: boolean;
  needsPhoneVerification: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [needsPhoneVerification, setNeedsPhoneVerification] = useState(false);

  // Memoized profile fetcher to prevent duplicate calls
  const fetchOrCreateProfile = useCallback(async (authUser: User) => {
    try {
      
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      if (error && error.code === 'PGRST116') {
        // Profile doesn't exist, create it
        const newProfile = {
          id: authUser.id,
          email: authUser.email || '',
          name: authUser.user_metadata?.name || 
                authUser.user_metadata?.full_name || 
                authUser.email?.split('@')[0] || 'User',
          role: 'user' as const,
          avatar_url: authUser.user_metadata?.avatar_url || 
                      authUser.user_metadata?.picture || null,
          phone: authUser.user_metadata?.phone || authUser.phone || null,
        };

        const { data: createdProfile, error: createError } = await supabase
          .from('profiles')
          .insert(newProfile)
          .select()
          .single();

        if (createError) {
          // Try fetching again (might have been created by trigger)
          const { data: retryData } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', authUser.id)
            .single();
          
          if (retryData) {
            setProfile(retryData);
            // Check if phone verification needed
            setNeedsPhoneVerification(!retryData.phone);
          }
        } else {
          setProfile(createdProfile);
          // Check if phone verification needed (for Google login without phone)
          setNeedsPhoneVerification(!createdProfile.phone);
          // Wallet is auto-created by handle_new_user() trigger — no direct insert needed
        }
      } else if (error) {
        // Differentiate: PGRST116 = profile not found (handled above);
        // network errors and RLS errors should be surfaced for debugging
        if (error.code === 'PGRST116') {
          // Should have been caught above; fall through as safety net
          console.warn('[AuthProvider] Profile not found (unexpected code path):', error);
        } else if (error.code === 'PGRST301' || error.code?.startsWith('PGRST')) {
          // RLS/permission error — user may not have access to their own profile row
          console.error('[AuthProvider] RLS/permission error fetching profile:', error);
        } else if (error.code === '42703') {
          // Column doesn't exist — schema mismatch, should be fixed in DB
          console.error('[AuthProvider] Schema mismatch fetching profile:', error);
        } else {
          // Network or other unexpected error
          console.error('[AuthProvider] Unexpected error fetching profile:', error);
        }
      } else {
        setProfile(data);
        // Check if phone verification needed
        setNeedsPhoneVerification(!data.phone);
      }
    } catch (err) {
      // Catch-all for unexpected exceptions (network failures, JSON parse errors, etc.)
      console.error('[AuthProvider] Exception in fetchOrCreateProfile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialized) return;
    

    // Initialize auth state
    const initAuth = async () => {
      try {
        // Get current session with lock to prevent race conditions
        const { data: { session: currentSession }, error } = await getSessionWithLock();
        
        if (error) {
          setLoading(false);
          return;
        }
        
        if (currentSession) {
          setSession(currentSession);
          setUser(currentSession.user);
          await fetchOrCreateProfile(currentSession.user);
        } else {
          setLoading(false);
        }
      } catch {
        setLoading(false);
      }
    };

    initAuth();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        
        // Update state synchronously first
        setSession(newSession);
        setUser(newSession?.user ?? null);
        
        if (newSession?.user) {
          // Fetch profile asynchronously
          await fetchOrCreateProfile(newSession.user);
        } else {
          setProfile(null);
          setLoading(false);
        }

        // Handle OAuth redirect - clean up URL hash
        if (event === 'SIGNED_IN' && window.location.hash.includes('access_token')) {
          window.history.replaceState(null, '', window.location.pathname);
        }
      }
    );

    setInitialized(true);

    return () => {
      subscription.unsubscribe();
    };
  }, [initialized, fetchOrCreateProfile]);

  const refreshProfile = async () => {
    if (user) {
      await fetchOrCreateProfile(user);
    }
  };

  const signIn = async (email: string, password: string, captchaToken?: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    // Update state immediately for faster UI response
    if (data?.user) {
      setUser(data.user);
      setSession(data.session);
      await fetchOrCreateProfile(data.user);
    }
    return { error };
  };

  const signUp = async (email: string, password: string, name: string, phone: string, captchaToken?: string) => {
    const options: { data: { name: string; phone: string }; emailRedirectTo: string; captchaToken?: string } = {
      data: { name, phone },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    };
    if (captchaToken) {
      options.captchaToken = captchaToken;
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options,
    });
    return { error };
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    return { error };
  };

  const signOut = async () => {
    // Clear local state immediately for instant UI feedback
    setUser(null);
    setProfile(null);
    setSession(null);
    
    // Clear auth cache to prevent stale session on next login
    clearAuthCache();
    
    // Clear all storage
    try {
      // Clear localStorage (except essential items)
      const essentialKeys = ['theme', 'language', 'cookieConsent'];
      const keysToRemove = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && !essentialKeys.includes(key) && 
            (key.startsWith('sb-') || key.includes('supabase') || key.includes('auth'))) {
          keysToRemove.push(key);
        }
      }
      
      keysToRemove.forEach(key => {
        localStorage.removeItem(key);
      });
      
      // Clear sessionStorage
      sessionStorage.clear();
      
      // Clear specific Supabase storage keys
      localStorage.removeItem('sb-current-session');
      localStorage.removeItem('sb-provider-token');
      localStorage.removeItem('sb-refresh-token');
      
    } catch {
      // Ignore storage errors
    }
    
    // Sign out from Supabase with scope: 'global' to clear all sessions
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    
    // Only log sign-out errors; do not throw to avoid blocking redirect
    if (error) {
      console.error('[Auth] Sign out error:', error);
    }
    
    // Clear only dynamic/API caches — preserve PWA precache for offline capability
    if (window.location.hostname !== 'localhost') {
      if ('caches' in window) {
        try {
          const cacheNames = await caches.keys();
          // Only delete caches related to API data, page content, or auth data.
          // Preserve PWA precache (e.g., 'workbox-precache', 'sw-precache') and static assets.
          const dynamicCaches = cacheNames.filter(name =>
            name.startsWith('zuxop-') ||
            name.includes('api-') ||
            name.includes('data-') ||
            name.includes('page-') ||
            name.includes('dynamic-') ||
            name.startsWith('supabase-')
          );
          await Promise.all(
            dynamicCaches.map(cacheName => caches.delete(cacheName))
          );
        } catch {
          // Ignore cache errors — non-critical during sign-out
        }
      }
    }

    // Force redirect to login page to ensure clean state
    window.location.href = '/login';
  };

  const updateProfile = async (data: Partial<Profile>) => {
    if (!user) return { error: new Error('Not authenticated') };
    
    const { error } = await supabase
      .from('profiles')
      .update(data)
      .eq('id', user.id);
    
    if (!error) {
      await fetchOrCreateProfile(user);
      // If phone was updated, recheck verification status
      if (data.phone) {
        setNeedsPhoneVerification(false);
      }
    }
    
    return { error };
  };

  // SECURITY: Unified admin check — check profile.role AND user_metadata.role as fallback
  // This ensures consistency with useAuth.ts RBAC + profile.role fallback
  const isAdmin = profile?.role === 'admin' || user?.user_metadata?.role === 'admin';

  const value = {
    user,
    profile,
    session,
    loading,
    needsPhoneVerification,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    updateProfile,
    refreshProfile,
    isAdmin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
