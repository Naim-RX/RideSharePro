import { createClient } from "@supabase/supabase-js";
export const storageKey = "rideshare-admin-auth";
let client;
export function getClient() {
  if (!client) {
    const url = import.meta.env.VITE_SUPABASE_URL,
      key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key)
      throw new Error(
        "Set the public Supabase URL and publishable key in admin/.env.",
      );
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey,
      },
      global: {
        fetch: async (input, options = {}) =>
          fetch(input, {
            ...options,
            signal: options.signal || AbortSignal.timeout(30000),
          }),
      },
    });
  }
  return client;
}
