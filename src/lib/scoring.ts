import type { Category } from "./scenarios/types.ts";

/** Score v0: a draft formula to agree with Mikey. Every event is stored, so it can be re-scored later. */
export const RULE = {
  deadEnd: 12,
  skip: 8,
  safety: 25,
  wrongPart: 4,
  quick: 3,
  hint: 3,
  passScore: 70,
  quickMs: 3000,
  /** module passes after this many different scenarios passed... */
  modulePassCount: 2,
  /** ...with at least this average best score */
  modulePassAvg: 75,
} as const;

export type RunEvent =
  | { t: number; step: string | null; type: "start"; scenario: string; guided: boolean }
  | { t: number; step: string | null; type: "step" }
  | { t: number; step: string | null; type: "hint" }
  | { t: number; step: string | null; type: "backup" }
  | { t: number; step: string | null; type: "choice"; choice: string; cat: Category; skip: boolean; ok: boolean; first: boolean; ms: number }
  | { t: number; step: string | null; type: "locate"; part: string; ok: boolean; first: boolean; ms: number }
  | { t: number; step: string | null; type: "finish"; score: number }
  // switched between walking and the overview; logged for replay, not scored
  | { t: number; step: string | null; type: "view"; view: "walk" | "overview" };

export interface Metrics {
  deadEnds: number;
  orderBreaks: number;
  safety: number;
  wrongParts: number;
  quick: number;
  hints: number;
  /** % of steps where the first action was right */
  firstTry: number;
}

export function computeMetrics(events: RunEvent[]): Metrics {
  const acts = events.filter((e): e is Extract<RunEvent, { type: "choice" | "locate" }> => e.type === "choice" || e.type === "locate");
  const firsts = acts.filter((e) => e.first);
  return {
    deadEnds: acts.filter((e) => e.type === "choice" && !e.ok).length,
    orderBreaks: acts.filter((e) => e.type === "choice" && e.skip).length,
    safety: acts.filter((e) => e.type === "choice" && e.cat === "safety").length,
    wrongParts: acts.filter((e) => e.type === "locate" && !e.ok).length,
    quick: acts.filter((e) => !e.ok && e.ms < RULE.quickMs).length,
    hints: events.filter((e) => e.type === "hint").length,
    firstTry: firsts.length ? Math.round((100 * firsts.filter((e) => e.ok).length) / firsts.length) : 0,
  };
}

export function score(m: Metrics): number {
  const s =
    100 -
    RULE.deadEnd * m.deadEnds -
    RULE.skip * m.orderBreaks -
    RULE.safety * m.safety -
    RULE.wrongPart * m.wrongParts -
    RULE.quick * m.quick -
    RULE.hint * m.hints;
  return Math.max(0, Math.min(100, Math.round(s)));
}

export const passed = (s: number, m: Metrics) => s >= RULE.passScore && m.safety === 0;

export interface RunSummary {
  scenario: string;
  score: number;
  pass: boolean;
}

/** Best run per scenario, then the module rule. */
export function moduleStatus(runs: RunSummary[]) {
  const best = new Map<string, RunSummary>();
  for (const r of runs) {
    const b = best.get(r.scenario);
    if (!b || r.score > b.score) best.set(r.scenario, r);
  }
  const passedRuns = [...best.values()].filter((r) => r.pass);
  const avg = passedRuns.length ? Math.round(passedRuns.reduce((a, r) => a + r.score, 0) / passedRuns.length) : 0;
  return { best, passed: passedRuns.length, avg, done: passedRuns.length >= RULE.modulePassCount && avg >= RULE.modulePassAvg };
}
