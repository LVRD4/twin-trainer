import { test } from "node:test";
import assert from "node:assert/strict";
import { AW4_SCENARIOS } from "../src/lib/scenarios/aw4.ts";
import { validateScenario } from "../src/lib/scenarios/types.ts";
import { PART_IDS } from "../src/lib/twin/parts.ts";
import { computeMetrics, score, passed, moduleStatus, type RunEvent } from "../src/lib/scoring.ts";
import { shopFloor, ROOM, SPAWN, partCenter } from "../src/lib/twin/geometry.ts";
import { Nav } from "../src/lib/twin/nav.ts";

test("every draft scenario is playable", () => {
  for (const s of AW4_SCENARIOS) assert.deepEqual(validateScenario(s, PART_IDS), [], s.id);
});

test("score v0: one dead end, one skip, one wrong part, two quick guesses = 70", () => {
  const ev: RunEvent[] = [
    { t: 0, step: "s1", type: "locate", part: "motor", ok: false, first: true, ms: 1000 },
    { t: 1, step: "s1", type: "locate", part: "feedtable", ok: true, first: false, ms: 4000 },
    { t: 2, step: "s2", type: "choice", choice: "b", cat: "elec", skip: true, ok: false, first: true, ms: 1500 },
    { t: 3, step: "s2", type: "choice", choice: "a", cat: "mech", skip: false, ok: true, first: false, ms: 5000 },
  ];
  const m = computeMetrics(ev);
  assert.equal(m.deadEnds, 1);
  assert.equal(m.orderBreaks, 1);
  assert.equal(m.wrongParts, 1);
  assert.equal(m.quick, 2);
  assert.equal(m.firstTry, 0);
  assert.equal(score(m), 70);
  assert.equal(passed(70, m), true);
});

test("a safety violation always fails", () => {
  const m = computeMetrics([{ t: 0, step: "s2", type: "choice", choice: "b", cat: "safety", skip: false, ok: false, first: true, ms: 9000 }]);
  assert.equal(passed(score(m), m), false);
});

test("module passes after 2 scenarios averaging 75+", () => {
  assert.equal(moduleStatus([{ scenario: "E-112", score: 80, pass: true }, { scenario: "E-207", score: 72, pass: true }]).done, true);
  assert.equal(moduleStatus([{ scenario: "E-112", score: 80, pass: true }, { scenario: "E-112", score: 95, pass: true }]).done, false);
});

test("walking: routes from the front of the press to a spot that sees the cabinet", () => {
  const { prims, blocks } = shopFloor();
  const nav = new Nav(ROOM, blocks);
  assert.equal(nav.blocked(SPAWN.x, SPAWN.z), false);
  const c = partCenter(prims, "cabinet")!;
  const spot = nav.viewSpot({ x: c[0], z: c[2] }, SPAWN);
  assert.ok(spot, "found a viewing spot");
  assert.ok(spot!.z < -1, "spot is behind the press, not in front");
  const path = nav.route(SPAWN.x, SPAWN.z, spot!.x, spot!.z);
  assert.ok(path && path.length >= 2, "path goes around the press");
  let x = SPAWN.x, z = SPAWN.z;
  for (const p of path!) { assert.ok(nav.clear(x, z, p.x, p.z), "each leg is walkable"); x = p.x; z = p.z; }
});

test("every locate answer has a reachable viewing spot", () => {
  const { prims, blocks } = shopFloor();
  const nav = new Nav(ROOM, blocks);
  for (const s of AW4_SCENARIOS)
    for (const st of s.steps)
      if (st.type === "locate")
        for (const part of st.answer) {
          const c = partCenter(prims, part as never)!;
          const spot = nav.viewSpot({ x: c[0], z: c[2] }, SPAWN);
          assert.ok(spot && nav.route(SPAWN.x, SPAWN.z, spot.x, spot.z), `${s.id}/${st.id}: ${part}`);
        }
});
