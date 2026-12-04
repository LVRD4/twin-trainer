import { NextResponse, type NextRequest } from "next/server";
import { currentProfile } from "@/lib/supabase/server";
import { computeMetrics, passed, score, type RunEvent } from "@/lib/scoring";

export const dynamic = "force-dynamic";

/** Save a finished run and every event in it. The score is recomputed here from the events. */
export async function POST(req: NextRequest) {
  const { sb, user, profile } = await currentProfile();
  if (!sb) return NextResponse.json({ error: "local mode" }, { status: 503 });
  if (!user || !profile) return NextResponse.json({ error: "sign in first" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.scenario !== "string" || !Array.isArray(body.events) || body.events.length > 2000)
    return NextResponse.json({ error: "bad run" }, { status: 400 });

  const events = body.events as RunEvent[];
  const metrics = computeMetrics(events);
  const s = score(metrics);

  const { data: scen } = await sb.from("scenarios").select("id").eq("code", body.scenario).limit(1).maybeSingle();

  const { data: run, error } = await sb
    .from("runs")
    .insert({
      user_id: user.id,
      org_id: profile.org_id,
      scenario_code: body.scenario,
      scenario_id: scen?.id ?? null,
      guided: !!body.guided,
      score: s,
      pass: passed(s, metrics),
      secs: Math.max(0, Math.round(Number(body.secs) || 0)),
      metrics,
    })
    .select("id")
    .single();
  if (error || !run) return NextResponse.json({ error: error?.message ?? "insert failed" }, { status: 500 });

  const rows = events.map((e) => {
    const { t, step, type, ...payload } = e as RunEvent & Record<string, unknown>;
    return { run_id: run.id, t_ms: Math.round(t), step_id: step, type, payload };
  });
  if (rows.length) {
    const { error: evErr } = await sb.from("run_events").insert(rows);
    if (evErr) return NextResponse.json({ error: evErr.message, run: run.id }, { status: 500 });
  }
  return NextResponse.json({ run: run.id, score: s });
}

/** ?scope=me: my runs. ?scope=org: my organization's runs if I am a leader, else my runs. */
export async function GET(req: NextRequest) {
  const { sb, user, profile } = await currentProfile();
  if (!sb) return NextResponse.json({ error: "local mode" }, { status: 503 });
  if (!user || !profile) return NextResponse.json({ error: "sign in first" }, { status: 401 });

  const wantOrg = req.nextUrl.searchParams.get("scope") === "org" && (profile.role === "leader" || profile.role === "admin");
  let q = sb
    .from("runs")
    .select("id, scenario_code, guided, score, pass, secs, metrics, created_at, profiles(display_name)")
    .order("created_at", { ascending: false })
    .limit(500);
  q = wantOrg ? q.eq("org_id", profile.org_id) : q.eq("user_id", user.id);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: org } = await sb.from("organizations").select("name").eq("id", profile.org_id).maybeSingle();
  const runs = (data ?? []).map((r) => {
    const who = r.profiles as unknown as { display_name: string | null } | null;
    return {
      id: r.id, trainee: who?.display_name ?? "Unknown", scenario: r.scenario_code, guided: r.guided,
      score: r.score, pass: r.pass, secs: r.secs, metrics: r.metrics, created_at: r.created_at,
    };
  });
  return NextResponse.json({ runs, scope: wantOrg ? "org" : "me", org: org?.name });
}
