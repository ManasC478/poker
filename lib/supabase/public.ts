import { createClient as createSupabaseClient } from "@supabase/supabase-js"

/**
 * Cookie-free Supabase client for cached reads. `unstable_cache` cannot
 * call dynamic APIs like `cookies()`, and this app's data is the same
 * for every viewer (no per-user auth), so cached queries use the plain
 * publishable-key client instead of the SSR cookie client.
 */
export function createPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } }
  )
}
