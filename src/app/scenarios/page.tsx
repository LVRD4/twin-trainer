import type { Scenario } from "@/lib/scenarios/types";
import { PART_IDS } from "@/lib/twin/parts";
import { AW4_SCENARIOS } from "@/lib/scenarios/aw4";

const TEMPLATE: Scenario = {
  id:'E-000', title:'Short name of the fault',
  hmi:{code:'E-000', text:'EXACT TEXT ON THE SCREEN', detail:'Second line on the screen'},
  symptoms:'What the operator sees, hears or smells when it happens.',
  tools:['Multimeter','Calipers'],
  rootCause:'What was actually wrong.', fix:'What fixed it, and how you confirmed.',
  steps:[
    {id:'s1', type:'locate', prompt:'Where do you look first? Click it.', answer:['partId'], hint:'Nudge without giving it away.', miss:'Why a wrong part is wrong.', found:'Confirmation shown when right.'},
    {id:'s2', type:'choice', prompt:'What do you do next?', options:[
      {id:'a', text:'The right move', cat:'mech', result:'next', feedback:'Why it is right.'},
      {id:'b', text:'A tempting wrong move', cat:'elec', skip:true, result:'dead', feedback:'What happens if you do this.'},
      {id:'c', text:'Another wrong move', cat:'soft', result:'dead', feedback:'What happens if you do this.'}]}
  ]
};

const ROWS: [string, string][] = [
  ["id, title", "The error code and a short name."],
  ["hmi", "What the control screen shows: code, text, second line."],
  ["symptoms", "What the trainee sees when the error appears."],
  ["tools", "Tools used to diagnose and fix it."],
  ["rootCause, fix", "The real cause and the fix, shown at the end."],
  ["steps", "In order. Each step is “locate” (click a part on the twin) or “choice” (pick an action)."],
  ["answer", `For locate steps: the part ids that count as right. Part ids: ${PART_IDS.join(", ")}.`],
  ["options", "For choice steps: 2 to 4 actions. cat = mech, elec, soft or safety. result = next, dead (dead end) or finish."],
  ["skip", "true when the action jumps ahead of the mechanical → electrical → software order. Counts against the score."],
  ["feedback", "What happens when the trainee picks it. Write it the way you would tell a new hire."],
];

export default function ScenariosPage() {
  return (
    <div className="band">
      <h2>One error = one block of data</h2>
      <p className="muted" style={{ marginTop: 6, maxWidth: "70ch" }}>
        Mikey writes each real error in this shape. Add it to the scenarios table in Supabase with status
        “published” (or to src/lib/scenarios/aw4.ts) and the app plays it. No code changes needed.
      </p>
      <div className="two" style={{ marginTop: 20 }}>
        <table className="stack">
          <thead><tr><th>Field</th><th>What goes in it</th></tr></thead>
          <tbody>{ROWS.map(([f, d]) => <tr key={f}><td><b>{f}</b></td><td>{d}</td></tr>)}</tbody>
        </table>
        <div>
          <h3>Blank template</h3>
          <pre>{JSON.stringify(TEMPLATE, null, 2)}</pre>
          <h3 style={{ marginTop: 16 }}>Worked example: {AW4_SCENARIOS[0].id}</h3>
          <pre>{JSON.stringify(AW4_SCENARIOS[0], null, 2)}</pre>
        </div>
      </div>
    </div>
  );
}
