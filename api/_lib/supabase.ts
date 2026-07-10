import { createClient } from '@supabase/supabase-js'

// Validate environment variables
// Vercel exposes VITE_ prefixed vars at both build-time AND runtime
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('[Supabase API] Missing env vars. VITE_SUPABASE_URL:', !!process.env.VITE_SUPABASE_URL, 'SUPABASE_URL:', !!process.env.SUPABASE_URL, 'SERVICE_ROLE_KEY:', !!supabaseKey)
}

// Server-side Supabase client with service role key (bypasses RLS)
// Only create client if env vars are present, otherwise create a mock that throws clear errors
const mockSupabase = {
  from: () => {
    throw new Error(
      'Supabase client not configured. Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.'
    )
  },
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
  },
}

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : (mockSupabase as unknown as ReturnType<typeof createClient>)
