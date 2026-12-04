"use client";

import type { Metrics, RunEvent } from "./scoring";

export interface NewRun {
  scenario: string;
  guided: boolean;
  score: number;
  pass: boolean;
  secs: number;
  metrics: Metrics;
  events: RunEvent[];
}

export interface SavedRun {
  id: string;
  trainee: string;
  scenario: string;
  guided: boolean;
  score: number;
  pass: boolean;
  secs: number;
  metrics: Metrics;
  created_at: string;
  sample?: boolean;
}

const KEY = "twin.local.runs";

function readLocal(): SavedRun[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

/** Saves to Supabase when signed in, otherwise to this browser. */
export async function saveRun(run: NewRun): Promise<{ where: "cloud" | "local" | "error"; error?: string }> {
  try {
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(run) });
    if (res.ok) return { where: "cloud" };
    if (res.status !== 401 && res.status !== 503) return { where: "error", error: (await res.json().catch(() => ({}))).error ?? res.statusText };
  } catch {
    // offline: fall through to local
  }
  try {
    const local = readLocal();
    const { events: _events, ...rest } = run; // events are only kept in the cloud
    local.push({ id: crypto.randomUUID(), trainee: "You (this browser)", created_at: new Date().toISOString(), ...rest });
    localStorage.setItem(KEY, JSON.stringify(local));
    return { where: "local" };
  } catch (e) {
    return { where: "error", error: String(e) };
  }
}

/** The signed-in user's runs, or this browser's runs in local mode. */
export async function listMyRuns(): Promise<SavedRun[]> {
  try {
    const res = await fetch("/api/runs?scope=me");
    if (res.ok) return (await res.json()).runs;
  } catch { /* fall through */ }
  return readLocal();
}

/** Everyone the viewer may see: a leader sees their organization; a trainee sees their own runs. */
export async function listVisibleRuns(): Promise<{ runs: SavedRun[]; scope: "org" | "me" | "local"; org?: string }> {
  try {
    const res = await fetch("/api/runs?scope=org");
    if (res.ok) return await res.json();
  } catch { /* fall through */ }
  return { runs: readLocal(), scope: "local" };
}
