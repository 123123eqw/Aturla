// @ts-nocheck
// Deno runtime - TypeScript errors expected in IDE environment

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export function getAdminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )
}

export function getUserClient(authHeader: string | null) {
  if (!authHeader) throw new Error('Missing authorization header')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    anonKey,
    { global: { headers: { Authorization: authHeader } } }
  )
}

export async function getAuthedUser(authHeader: string | null) {
  if (!authHeader) throw new Error('Missing authorization header')
  
  // Use admin client to verify the JWT token — more reliable than creating a user client
  // This works regardless of whether SUPABASE_ANON_KEY is set
  const token = authHeader.replace('Bearer ', '')
  const adminClient = getAdminClient()
  const { data: { user }, error } = await adminClient.auth.getUser(token)
  if (error || !user) throw new Error('Unauthorized')
  return user
}
