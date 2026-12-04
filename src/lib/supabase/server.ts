import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from "./config";

/** Server-side client bound to the signed-in user's cookies. null in local-only mode. */
export async function supabaseServer() {
  if (!hasSupabase) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list: Parameters<SetAllCookies>[0]) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // called from a Server Component: the middleware refreshes the session instead
        }
      },
    },
  });
}

export async function currentProfile() {
  const sb = await supabaseServer();
  if (!sb) return { sb: null, user: null, profile: null } as const;
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { sb, user: null, profile: null } as const;
  const { data: profile } = await sb.from("profiles").select("id, display_name, role, org_id").eq("id", user.id).single();
  return { sb, user, profile } as const;
}
