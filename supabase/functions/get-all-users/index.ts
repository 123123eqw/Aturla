// @ts-nocheck
// Get all users from auth.users with admin service role

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { corsHeaders, corsResponse, corsError } from '../_shared/cors.ts';

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Create Supabase client with service role key (bypasses RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Get current user from JWT
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return corsError('Unauthorized', 401);
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      return corsError('Unauthorized', 401);
    }

    // Check if user is admin
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profileError || profile?.role !== 'admin') {
      return corsError('Forbidden - Admin only', 403);
    }

    // Fetch all users from auth.users
    const { data: authUsers, error: authError } = await supabaseAdmin.auth.admin.listUsers();

    if (authError) {
      console.error('Error fetching auth users:', authError);
      return corsError('Failed to fetch users', 500);
    }

    // Fetch all profiles
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('*');

    if (profilesError) {
      console.error('Error fetching profiles:', profilesError);
    }

    // Fetch all wallets (service role bypasses RLS)
    const { data: wallets, error: walletsError } = await supabaseAdmin
      .from('wallets')
      .select('user_id, balance');

    if (walletsError) {
      console.error('Error fetching wallets:', walletsError);
    }

    // Fetch all coin balances (service role bypasses RLS)
    const { data: coins, error: coinsError } = await supabaseAdmin
      .from('user_coins')
      .select('user_id, balance');

    if (coinsError) {
      console.error('Error fetching user_coins:', coinsError);
    }

    const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
    const walletMap = new Map(wallets?.map(w => [w.user_id, w.balance]) || []);
    const coinMap = new Map(coins?.map(c => [c.user_id, c.balance]) || []);

    // Merge auth users with profiles, wallets, and coins
    const users = authUsers.users.map((authUser: any) => {
      const profile = profileMap.get(authUser.id);
      return {
        id: authUser.id,
        email: authUser.email || profile?.email || `user-${authUser.id.slice(0, 8)}@unknown.com`,
        name: profile?.name || authUser.user_metadata?.name || authUser.user_metadata?.full_name || null,
        role: profile?.role || 'user',
        avatar_url: profile?.avatar_url || authUser.user_metadata?.avatar_url || null,
        phone: profile?.phone || authUser.phone || null,
        created_at: authUser.created_at,
        last_sign_in_at: authUser.last_sign_in_at,
        email_confirmed_at: authUser.email_confirmed_at,
        wallet_balance: walletMap.get(authUser.id) || 0,
        coin_balance: coinMap.get(authUser.id) || 0,
      };
    });

    return corsResponse({ users });
  } catch (error) {
    console.error('Unexpected error:', error);
    return corsError('Internal server error', 500);
  }
});
