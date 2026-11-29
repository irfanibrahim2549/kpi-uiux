import { createClient } from "@supabase/supabase-js";

/**
 * SERVER-ONLY Admin Client using SUPABASE_SERVICE_ROLE_KEY.
 * Never import this file in any Client Component.
 */
export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey || serviceKey.includes("your-supabase")) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
