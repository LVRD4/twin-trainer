import { supabaseServer } from "@/lib/supabase/server";
import { PART_IDS } from "@/lib/twin/parts";
import { AW4_SCENARIOS } from "./aw4";
import { validateScenario, type Scenario } from "./types";

/**
 * Published scenarios for a machine from Supabase, or the built-in drafts when
 * Supabase is not set up, the user is signed out, or nothing is published yet.
 */
export async function loadScenarios(machineSlug = "arden-aw4"): Promise<{ scenarios: Scenario[]; source: "db" | "builtin" }> {
  const sb = await supabaseServer();
  if (sb) {
    const { data } = await sb
      .from("scenarios")
      .select("data, machines!inner(slug)")
      .eq("machines.slug", machineSlug)
      .eq("status", "published")
      .order("code");
    const playable = (data ?? []).map((r) => r.data as Scenario).filter((s) => validateScenario(s, PART_IDS).length === 0);
    if (playable.length) return { scenarios: playable, source: "db" };
  }
  return { scenarios: AW4_SCENARIOS, source: "builtin" };
}
