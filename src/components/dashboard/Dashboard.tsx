"use client";

import { useEffect, useState } from "react";
import { listVisibleRuns, type SavedRun } from "@/lib/runs";
import { moduleStatus, RULE } from "@/lib/scoring";

const SAMPLE: SavedRun[] = [
  { id: "s1", trainee: "Dana R.", scenario: "E-112", score: 88, pass: true, guided: false, secs: 212, created_at: "", sample: true, metrics: { firstTry: 80, deadEnds: 1, orderBreaks: 0, safety: 0, wrongParts: 0, quick: 0, hints: 0 } },
  { id: "s2", trainee: "Dana R.", scenario: "E-207", score: 76, pass: true, guided: false, secs: 305, created_at: "", sample: true, metrics: { firstTry: 60, deadEnds: 1, orderBreaks: 1, safety: 0, wrongParts: 1, quick: 0, hints: 0 } },
  { id: "s3", trainee: "Luis M.", scenario: "E-305", score: 43, pass: false, guided: true, secs: 190, created_at: "", sample: true, metrics: { firstTry: 50, deadEnds: 2, orderBreaks: 1, safety: 1, wrongParts: 0, quick: 0, hints: 0 } },
  { id: "s4", trainee: "Priya K.", scenario: "E-207", score: 96, pass: true, guided: false, secs: 158, created_at: "", sample: true, metrics: { firstTry: 100, deadEnds: 0, orderBreaks: 0, safety: 0, wrongParts: 1, quick: 0, hints: 0 } },
];

const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function Dashboard({ scenarios }: { scenarios: { id: string; title: string }[] }) {
  const [data, setData] = useState<{ runs: SavedRun[]; scope: "org" | "me" | "local"; org?: string } | null>(null);
  const [showSample, setShowSample] = useState(true);
  useEffect(() => { listVisibleRuns().then(setData); }, []);
  if (!data) return <div className="band muted">Loading…</div>;

  const title = (id: string) => scenarios.find((s) => s.id === id)?.title ?? id;
  const all = data.runs.concat(showSample ? SAMPLE : []);
  const people = new Map<string, SavedRun[]>();
  all.forEach((r) => people.set(r.trainee, [...(people.get(r.trainee) ?? []), r]));
  const names = [...people.keys()].sort();
  const safety = all.reduce((a, r) => a + r.metrics.safety, 0);
  const scopeNote = data.scope === "org" ? `${data.org ?? "Your organization"} · all trainees` : data.scope === "me" ? "Your runs only. Leaders see their whole organization." : "Local mode: runs saved in this browser.";

  return (
    <div className="band">
      <h2>Who is ready to work on the AW-4</h2>
      <p className="muted" style={{ marginTop: 6 }}>Module 1 · {scopeNote}</p>
      <div className="kpis">
        <div className="kpi"><span className="muted">Trainees</span><b>{names.length}</b></div>
        <div className="kpi"><span className="muted">Errors worked</span><b>{all.length}</b></div>
        <div className="kpi"><span className="muted">Average score</span><b>{avg(all.map((r) => r.score))}</b></div>
        <div className="kpi"><span className="muted">Safety violations</span><b style={{ color: safety ? "var(--red)" : undefined }}>{safety}</b></div>
      </div>
      <div className="scroll">
        <table className="stack">
          <thead><tr><th>Trainee</th><th>Module status</th><th className="n">Errors passed</th><th className="n">Best avg score</th><th className="n">Right first try</th><th className="n">Dead ends</th><th className="n">Skipped order</th><th className="n">Safety</th></tr></thead>
          <tbody>
            {names.map((n) => {
              const rs = people.get(n)!;
              const ms = moduleStatus(rs);
              const sf = rs.reduce((a, r) => a + r.metrics.safety, 0);
              return (
                <tr key={n}>
                  <td><b>{n}</b>{rs[0].sample && <span className="muted"> sample</span>}</td>
                  <td>{sf ? <span className="pill fail">Safety review</span> : ms.done ? <span className="pill pass">Passed</span> : <span className="pill prog">In progress</span>}</td>
                  <td className="n">{ms.passed} of {scenarios.length}</td>
                  <td className="n">{avg([...ms.best.values()].map((r) => r.score))}</td>
                  <td className="n">{avg(rs.map((r) => r.metrics.firstTry))}%</td>
                  <td className="n">{rs.reduce((a, r) => a + r.metrics.deadEnds, 0)}</td>
                  <td className="n">{rs.reduce((a, r) => a + r.metrics.orderBreaks, 0)}</td>
                  <td className="n">{sf}</td>
                </tr>
              );
            })}
            {!names.length && <tr><td colSpan={8} className="muted">No runs yet. Work an error on the Train page.</td></tr>}
          </tbody>
        </table>
      </div>
      <h3 style={{ marginTop: 28 }}>Recent runs</h3>
      <div className="scroll">
        <table className="stack">
          <thead><tr><th>Trainee</th><th>Error</th><th>Mode</th><th className="n">Score</th><th>Result</th><th className="n">Time</th></tr></thead>
          <tbody>
            {all.slice(0, 20).map((r) => (
              <tr key={r.id}>
                <td>{r.trainee}</td><td>{r.scenario} · {title(r.scenario)}</td><td>{r.guided ? "Guided" : "Unguided"}</td>
                <td className="n">{r.score}</td>
                <td><span className={`pill ${r.pass ? "pass" : "fail"}`}>{r.pass ? "Passed" : "Not passed"}</span></td>
                <td className="n">{mmss(r.secs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bar" style={{ marginTop: 16 }}>
        <label className="row"><input type="checkbox" checked={showSample} onChange={(e) => setShowSample(e.target.checked)} /> Show sample trainees</label>
      </div>
      <details style={{ marginTop: 20 }}>
        <summary>How the score works (v0, to agree with Mikey)</summary>
        <p className="muted" style={{ marginTop: 8 }}>
          Start at 100. Minus {RULE.deadEnd} per dead end, {RULE.skip} for skipping the mechanical → electrical → software order,
          {" "}{RULE.safety} per safety violation, {RULE.wrongPart} per wrong part clicked, {RULE.quick} per wrong answer given in under 3 seconds,
          {" "}{RULE.hint} per hint. Pass = {RULE.passScore}+ and no safety violations. Every click is stored, so runs can be re-scored when the formula changes.
        </p>
      </details>
    </div>
  );
}
