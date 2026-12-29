"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { Scenario, Step } from "@/lib/scenarios/types";
import { computeMetrics, moduleStatus, passed, RULE, score, type Metrics, type RunEvent } from "@/lib/scoring";
import { PARTS, PART_IDS, type PartId } from "@/lib/twin/parts";
import { listMyRuns, saveRun, type SavedRun } from "@/lib/runs";
import type { TwinApi, TwinVisual, View } from "@/components/twin/ShopFloorScene";
import { padKeys } from "@/components/twin/ShopFloorScene";

// three.js only runs in the browser
const ShopFloorScene = dynamic(() => import("@/components/twin/ShopFloorScene"), {
  ssr: false,
  loading: () => <div className="scene-wait">Loading the shop floor…</div>,
});

type Phase = "idle" | "running" | "step" | "dead" | "done";

interface Result extends Metrics { score: number; pass: boolean; secs: number }

export default function TrainerStation({ scenarios, moduleName, signedIn, displayName }: {
  scenarios: Scenario[];
  moduleName: string;
  signedIn: boolean;
  displayName: string | null;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [sc, setSc] = useState<Scenario | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [note, setNote] = useState("");
  const [miss, setMiss] = useState("");
  const [dead, setDead] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [guided, setGuided] = useState(true);
  const [pick, setPick] = useState("next");
  const [selected, setSelected] = useState<PartId | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [saveMsg, setSaveMsg] = useState("");
  const [history, setHistory] = useState<SavedRun[]>([]);
  const [locked, setLocked] = useState(false);
  const [sheets, setSheets] = useState(0);
  const [view, setView] = useState<View>("walk");

  const visual = useRef<TwinVisual>({ running: false, alarm: false, glowing: [], selected: null });
  const api = useRef<TwinApi | null>(null);
  const arrow = useRef<HTMLDivElement>(null);
  const events = useRef<RunEvent[]>([]);
  const acted = useRef<Record<string, boolean>>({});
  const startAt = useRef(0);
  const shownAt = useRef(0);
  const live = useRef({ phase, step, sc, guided });
  live.current = { phase, step, sc, guided };

  useEffect(() => { listMyRuns().then(setHistory); }, []);
  useEffect(() => { visual.current.selected = selected; }, [selected]);

  const viewNow = useRef(view);
  viewNow.current = view;
  const switchView = useCallback((v: View) => {
    if (v === viewNow.current) return;
    viewNow.current = v;
    setView(v);
    const ph = live.current.phase;
    if (ph !== "idle" && ph !== "done") log({ type: "view", view: v });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // V flips between walking and the overview
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target;
      if (e.code !== "KeyV" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      switchView(viewNow.current === "walk" ? "overview" : "walk");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [switchView]);

  const log = (e: Omit<RunEvent, "t" | "step"> & Record<string, unknown>) =>
    events.current.push({ t: Date.now() - startAt.current, step: live.current.step?.id ?? null, ...e } as RunEvent);

  const goStep = useCallback((s: Scenario, st: Step, isGuided: boolean) => {
    setStep(st); setPhase("step"); setMiss(""); setDead(""); setShowHint(false);
    live.current.step = st;
    shownAt.current = Date.now();
    log({ type: "step" });
    visual.current.glowing = isGuided && st.type === "locate" ? (st.answer as PartId[]) : [];
    if (isGuided && st.type === "locate") api.current?.goTo(st.answer[0] as PartId);
  }, []);

  function start() {
    const best = moduleStatus(history.map((r) => ({ scenario: r.scenario, score: r.score, pass: r.pass }))).best;
    let s = scenarios.find((x) => x.id === pick);
    if (!s) {
      const open = scenarios.filter((x) => !best.get(x.id)?.pass);
      const pool = open.length ? open : scenarios;
      s = pool[Math.floor(Math.random() * pool.length)];
    }
    events.current = []; acted.current = {};
    startAt.current = Date.now();
    setSc(s); setStep(null); setNote(""); setResult(null); setSaveMsg(""); setSelected(null);
    live.current.sc = s;
    log({ type: "start", scenario: s.id, guided });
    setPhase("running");
    visual.current.running = true; visual.current.alarm = false;
    let n = 0;
    const tick = setInterval(() => { n += 37; setSheets(n); }, 100);
    const chosen = s;
    setTimeout(() => {
      clearInterval(tick);
      visual.current.running = false; visual.current.alarm = true;
      goStep(chosen, chosen.steps[0], guided);
    }, 2600);
  }

  function act(ok: boolean, e: Record<string, unknown>) {
    const id = live.current.step!.id;
    const first = !acted.current[id];
    acted.current[id] = true;
    log({ ...e, ok, first, ms: Date.now() - shownAt.current } as never);
  }

  function next() {
    const s = live.current.sc!, i = s.steps.indexOf(live.current.step!);
    goStep(s, s.steps[i + 1], live.current.guided);
  }

  function choose(id: string) {
    const st = live.current.step;
    if (!st || st.type !== "choice") return;
    const o = st.options.find((x) => x.id === id)!;
    const ok = o.result !== "dead";
    act(ok, { type: "choice", choice: id, cat: o.cat, skip: !!o.skip });
    if (!ok) { setPhase("dead"); setDead(o.feedback); setNote(""); return; }
    setNote(o.feedback);
    if (o.result === "finish") return finish();
    next();
  }

  const pickPart = useCallback((part: PartId) => {
    setSelected(part);
    const { phase: ph, step: st } = live.current;
    if (ph === "step" && st?.type === "locate") {
      const ok = st.answer.includes(part);
      act(ok, { type: "locate", part });
      if (ok) { setNote(st.found); next(); return; }
      setMiss(`That is the ${PARTS[part].name.toLowerCase()}. ${st.miss}`);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function finish() {
    const m = computeMetrics(events.current);
    const sc0 = score(m);
    const r: Result = { ...m, score: sc0, pass: passed(sc0, m), secs: Math.round((Date.now() - startAt.current) / 1000) };
    log({ type: "finish", score: sc0 });
    visual.current.alarm = false; visual.current.glowing = [];
    setResult(r); setPhase("done"); setNote("");
    const s = live.current.sc!;
    const out = await saveRun({ scenario: s.id, guided, score: r.score, pass: r.pass, secs: r.secs, metrics: m, events: events.current });
    setSaveMsg(out.where === "cloud" ? "Saved to your account." : out.where === "local" ? "Saved in this browser only. Sign in to keep results." : `Could not save: ${out.error}`);
    setHistory(await listMyRuns());
  }

  const ms = moduleStatus(history.map((r) => ({ scenario: r.scenario, score: r.score, pass: r.pass })));
  const idx = sc && step ? sc.steps.indexOf(step) : -1;

  return (
    <div className="station">
      <aside className="panel" aria-live="polite">
        <Hmi phase={phase} sc={sc} sheets={sheets} />

        {phase === "idle" && (
          <>
            <div>
              <h2>{moduleName}</h2>
              <p className="muted">Find and fix the fault. You are scored on how you think, not just whether you finish.</p>
            </div>
            <div className="field">
              <label htmlFor="pk">Error to work</label>
              <select id="pk" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="next">Next error I have not passed</option>
                {scenarios.map((s) => <option key={s.id} value={s.id}>{s.id} · {s.title}</option>)}
              </select>
            </div>
            <label className="row"><input type="checkbox" checked={guided} onChange={(e) => setGuided(e.target.checked)} /> Guided run: walk me to the right spot</label>
            <button className="go" onClick={start}>Start the machine</button>
            <div className="card">
              <div className="bar spread" style={{ marginBottom: 10 }}>
                <h3 style={{ margin: 0 }}>Your progress</h3>
                {ms.done ? <span className="pill pass">Module passed</span> : <span className="muted">{ms.passed} of {scenarios.length} passed</span>}
              </div>
              <div className="kv">
                {scenarios.map((s) => {
                  const b = ms.best.get(s.id);
                  return (<Fragment key={s.id}><span>{s.id} · {s.title}</span><b>{b ? `${b.score}${b.pass ? " ✓" : ""}` : "—"}</b></Fragment>);
                })}
              </div>
              {!ms.done && <p className="muted" style={{ marginTop: 10 }}>The module passes after {RULE.modulePassCount} different errors are passed with an average of {RULE.modulePassAvg} or more.</p>}
            </div>
            {!signedIn && <p className="muted">Not signed in: results stay in this browser. <Link href="/login">Sign in</Link></p>}
            {signedIn && displayName && <p className="muted">Training as <b>{displayName}</b></p>}
            <div className="keys" aria-label="Controls">
              <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows to walk</span>
              <span><kbd>Drag</kbd> to look around</span>
              <span><kbd>Click</kbd> the floor to walk there, or a part to learn it</span>
              <span><kbd>V</kbd> to switch to the overview</span>
            </div>
          </>
        )}

        {phase === "running" && (
          <div><h2>Machine running</h2><p className="muted">Watch the press and the tower light. Something is about to go wrong.</p></div>
        )}

        {(phase === "step" || phase === "dead") && sc && step && (
          <>
            <div className="bar spread">
              <span className="muted">{sc.id} · {guided ? "Guided" : "Unguided"}</span>
              <div className="dots" aria-label={`Step ${idx + 1} of ${sc.steps.length}`}>
                {sc.steps.map((s, k) => <i key={s.id} className={k < idx ? "done" : k === idx ? "cur" : ""} />)}
              </div>
            </div>
            {idx === 0 && <p>{sc.symptoms}</p>}
            {note && <div className="note">{note}</div>}
            {phase === "dead" ? (
              <>
                <div className="bad" role="alert"><b>Dead end</b>{dead}</div>
                <button className="go" onClick={() => { log({ type: "backup" }); goStep(sc, step, guided); }}>Back up and choose again</button>
              </>
            ) : (
              <>
                <p className="prompt">{step.prompt}</p>
                {step.type === "choice" ? (
                  <div className="opts">{step.options.map((o) => <button key={o.id} className="opt" onClick={() => choose(o.id)}>{o.text}</button>)}</div>
                ) : (
                  <>
                    <p className="muted">Walk to it and click the part. Look around the whole machine, front and back.</p>
                    {miss && <div className="bad">{miss}</div>}
                    <details>
                      <summary>Can&apos;t find it? Pick from a list</summary>
                      <div className="chips">{PART_IDS.map((k) => <button key={k} onClick={() => pickPart(k)}>{PARTS[k].name}</button>)}</div>
                    </details>
                  </>
                )}
                {guided || showHint
                  ? <p className="muted"><b>Hint:</b> {step.hint ?? "Think mechanical first, then electrical, then software."}</p>
                  : <button className="plain" onClick={() => { log({ type: "hint" }); setShowHint(true); }}>Show a hint (−{RULE.hint})</button>}
              </>
            )}
            {selected && <div className="card"><h3>{PARTS[selected].name}</h3><p className="muted">{PARTS[selected].about}</p></div>}
          </>
        )}

        {phase === "done" && sc && result && (
          <>
            <div>
              <span className={`pill ${result.pass ? "pass" : "fail"}`}>{result.pass ? "Passed" : "Not passed yet"}</span>
              <div className="big">{result.score}<span className="of"> / 100</span></div>
              <p className="muted">Score v0 · pass is {RULE.passScore}+ with no safety violations</p>
            </div>
            <div className="card kv">
              <span>Right on the first try</span><b>{result.firstTry}%</b>
              <span>Dead ends hit</span><b>{result.deadEnds}</b>
              <span>Skipped the check order</span><b>{result.orderBreaks}</b>
              <span>Safety violations</span><b>{result.safety}</b>
              <span>Wrong parts clicked</span><b>{result.wrongParts}</b>
              <span>Quick wrong guesses</span><b>{result.quick}</b>
              <span>Hints used</span><b>{result.hints}</b>
              <span>Time</span><b>{Math.floor(result.secs / 60)}:{String(result.secs % 60).padStart(2, "0")}</b>
            </div>
            <div className="card">
              <h3>What was wrong</h3>
              <p>{sc.rootCause}</p>
              <p className="muted"><b>Fix:</b> {sc.fix}</p>
              <p className="muted"><b>Tools:</b> {sc.tools.join(", ")}</p>
            </div>
            {saveMsg && <p className="muted">{saveMsg}</p>}
            <div className="bar">
              <button className="go" onClick={() => { setPhase("idle"); setPick("next"); setSelected(null); }}>Next error</button>
              <button className="plain" onClick={() => { setPick(sc.id); setPhase("idle"); }}>Try this one again</button>
              <Link href="/dashboard" className="muted" style={{ marginLeft: 4 }}>See dashboard</Link>
            </div>
          </>
        )}
      </aside>

      <div className={`fig${locked ? " locked" : ""}`}>
        <div className="scene">
        <ShopFloorScene
          visual={visual}
          apiRef={api}
          arrowRef={arrow}
          selected={selected}
          view={view}
          onPick={pickPart}
          wantsGuard={() => { const st = live.current.step; return live.current.phase === "step" && st?.type === "locate" && st.answer.includes("guard"); }}
          onLockChange={setLocked}
        />
        </div>
        {locked && <div className="cross" />}
        <div className="arrow" ref={arrow} hidden><i aria-hidden="true" /><span>Look here</span></div>
        <div className="viewswitch" role="group" aria-label="View">
          <button aria-pressed={view === "walk"} onClick={() => switchView("walk")}>Walk</button>
          <button aria-pressed={view === "overview"} onClick={() => switchView("overview")}>Overview</button>
        </div>
        <div className="figbar">
          <button onClick={() => api.current?.reset()}>Back to start</button>
          {view === "walk" && <button className="finepointer" onClick={() => api.current?.lockMouse()}>Mouse-look (Esc to exit)</button>}
        </div>
        {view === "walk" && <TouchPad />}
        <div className="fighelp">
          {view === "walk"
            ? <>W A S D or arrows to walk · Shift to hurry · Q / E to turn<br />Drag to look · click the floor to walk there · V for overview</>
            : <>Drag to orbit · right-drag to slide · scroll to zoom<br />Click the floor to walk there · W A S D to walk · V to walk view</>}
        </div>
      </div>
    </div>
  );
}

function Hmi({ phase, sc, sheets }: { phase: Phase; sc: Scenario | null; sheets: number }) {
  return (
    <div className="hmi" role="status">
      <div className="hmi-bar"><span>ARDEN AW-4 · HMI</span><span>UNIT 1</span></div>
      <div className="hmi-body">
        {phase === "idle" && (<><div className="idle">READY · PRESS STOPPED</div><div className="idle">Start the machine to begin.</div></>)}
        {phase === "running" && (<><div className="run">RUNNING</div><div>Sheets: {sheets} · 8,000 sheets/h</div></>)}
        {phase === "done" && sc && (<><div className="run">{sc.hmi.code} CLEARED</div><div>Press ready to run.</div></>)}
        {(phase === "step" || phase === "dead") && sc && (
          <><div className="code">{sc.hmi.code}</div><div>{sc.hmi.text}</div><div className="detail">{sc.hmi.detail}</div></>
        )}
      </div>
    </div>
  );
}

function TouchPad() {
  const bind = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); padKeys.add(k); },
    onPointerUp: () => padKeys.delete(k),
    onPointerLeave: () => padKeys.delete(k),
    onPointerCancel: () => padKeys.delete(k),
  });
  return (
    <div className="pad" aria-label="Walk controls">
      <button aria-label="Walk forward" style={{ gridArea: "f" }} {...bind("f")}>▲</button>
      <button aria-label="Turn left" style={{ gridArea: "l" }} {...bind("tl")}>⟲</button>
      <button aria-label="Walk back" style={{ gridArea: "b" }} {...bind("b")}>▼</button>
      <button aria-label="Turn right" style={{ gridArea: "r" }} {...bind("tr")}>⟳</button>
    </div>
  );
}
