export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** false = local-only mode: no sign-in, runs saved in the browser. */
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
