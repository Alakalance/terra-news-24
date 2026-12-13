import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Supabase is optional: the app keeps working on localStorage when these
// env vars are not set. Never hard-code a project URL or key here — set
// VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (local) and in
// Netlify → Site settings → Environment variables (deployed site).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

// The one email allowed to create the Super Admin account and sign in as
// Super Admin. Not a secret, just an allowlist — change it if ownership changes.
export const SUPER_ADMIN_EMAIL = '222nexoramedia@gmail.com';

export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(supabaseUrl as string, supabaseAnonKey as string)
  : null;

// A separate Supabase client whose Auth session lives only in memory.
// Used to create a staff member's Auth account WITHOUT disturbing the
// Super Admin's own signed-in session: a normal signUp on the main client
// would switch the session to the new user and sign the admin out.
const memoryAuthStorage = (() => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    }
  };
})();

/**
 * Create a real login account for a staff member in Supabase Auth.
 * The password is stored only in Auth (hashed) — never in a table.
 * Returns { ok: true } on success, or { ok: false, error } on failure
 * (e.g. the email already has an account).
 */
export async function createStaffAuthAccount(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  const staffClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: memoryAuthStorage
    }
  });
  const { error } = await staffClient.auth.signUp({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
