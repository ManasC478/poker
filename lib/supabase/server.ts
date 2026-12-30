import { createClient as createSupabaseClient } from "@supabase/supabase-js"

/**
 * Server Supabase client. Deliberately cookie-free: the app has no
 * per-user auth, so there is no session to carry, and cookie-free is
 * what allows cached reads (`unstable_cache` forbids `cookies()`).
 * If auth is ever added, this needs the @supabase/ssr cookie client
 * back — and the standings cache in lib/data.ts needs revisiting.
 */
export async function createClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } }
  )
}
