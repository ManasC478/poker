import { createClient as createSupabaseClient } from "@supabase/supabase-js"

/**
 * Cookie-free Supabase client for cached server reads. This still runs
 * only on the server (route handlers / RSC) — it is not a browser client.
 * `unstable_cache` cannot call dynamic APIs like `cookies()`, and this
 * app has no per-user auth, so the cookie session the SSR client carries
 * holds nothing; cached queries use this plain publishable-key client.
 */
export function createCacheClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } }
  )
}
