/**
 * One error scenario = one block of data. Mikey writes these; the app plays them.
 * Keep this file framework-free: it is imported by the app, the seed script and tests.
 */

export type Category = "mech" | "elec" | "soft" | "safety";

export interface LocateStep {
  id: string;
  type: "locate";
  prompt: string;
  /** Part ids that count as right. See PART_IDS in src/lib/twin/parts.ts. */
  answer: string[];
  hint?: string;
  /** Shown after "That is the <part>." when a wrong part is clicked. */
  miss: string;
  /** Shown when the right part is clicked. */
  found: string;
}

export interface ChoiceOption {
  id: string;
  text: string;
  cat: Category;
  /** next = go to the following step, dead = dead end (back up), finish = solved */
  result: "next" | "dead" | "finish";
  /** true when the action jumps ahead of the mechanical → electrical → software order */
  skip?: boolean;
  feedback: string;
}

export interface ChoiceStep {
  id: string;
  type: "choice";
  prompt: string;
  hint?: string;
  options: ChoiceOption[];
}

export type Step = LocateStep | ChoiceStep;

export interface Scenario {
  /** The error code, e.g. "E-112". Unique within a machine. */
  id: string;
  title: string;
  /** true until a real technician has written or reviewed it */
  draft?: boolean;
  hmi: { code: string; text: string; detail: string };
  symptoms: string;
  tools: string[];
  rootCause: string;
  fix: string;
  steps: Step[];
}

/** Returns a list of problems; empty means the scenario is playable. */
export function validateScenario(s: Scenario, partIds: readonly string[]): string[] {
  const errs: string[] = [];
  if (!s.id) errs.push("missing id");
  if (!s.steps?.length) errs.push(`${s.id}: no steps`);
  const ids = new Set<string>();
  let finishes = 0;
  s.steps?.forEach((st, i) => {
    if (ids.has(st.id)) errs.push(`${s.id}: duplicate step id ${st.id}`);
    ids.add(st.id);
    if (st.type === "locate") {
      if (!st.answer.length) errs.push(`${s.id}/${st.id}: locate step has no answer`);
      st.answer.forEach((p) => { if (!partIds.includes(p)) errs.push(`${s.id}/${st.id}: unknown part "${p}"`); });
    } else {
      if (st.options.length < 2) errs.push(`${s.id}/${st.id}: needs at least 2 options`);
      if (!st.options.some((o) => o.result !== "dead")) errs.push(`${s.id}/${st.id}: every option is a dead end`);
      finishes += st.options.filter((o) => o.result === "finish").length;
      if (i === s.steps.length - 1 && !st.options.some((o) => o.result === "finish"))
        errs.push(`${s.id}/${st.id}: last step needs a finish option`);
    }
  });
  if (!finishes) errs.push(`${s.id}: no option finishes the scenario`);
  return errs;
}
