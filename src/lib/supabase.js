// Supabase client, created only when configured via env. When the env vars are
// absent the app runs fully local/offline (this module exports a null client and
// `isSupabaseConfigured === false`), so cloud sync is a strictly additive layer.

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env?.VITE_SUPABASE_URL
const anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
