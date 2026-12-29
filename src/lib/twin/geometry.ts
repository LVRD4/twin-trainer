import type { PartId } from "./parts.ts";

/**
 * The shop floor as plain data: primitives to draw and rectangles you can't walk through.
 * Units are metres, y is up, the press runs along x. This is a stand-in until a real 3D model
 * (glTF from a 3D artist) replaces the press: keep part ids the same when that happens.
 */

export type Vec3 = [number, number, number];

export type Prim =
  | { kind: "box"; part: PartId | null; size: Vec3; pos: Vec3; rot?: Vec3; color: number; spin?: false; glass?: boolean; emissive?: number; role?: Role }
  | { kind: "cyl"; part: PartId | null; r: number; len: number; axis: "x" | "y" | "z"; pos: Vec3; color: number; spin?: boolean; emissive?: number; role?: Role }
  | { kind: "sphere"; part: PartId | null; r: number; pos: Vec3; color: number; emissive?: number }
  | { kind: "tube"; part: PartId | null; points: Vec3[]; radius: number; closed: boolean; color: number };

/** Prims the scene drives directly: screen colour and tower light (press 1 only), and room walls (cut away in overview). */
export type Role = "screen" | "lightRed" | "lightAmber" | "lightGreen" | "wall";

export interface Rect { x0: number; x1: number; z0: number; z1: number }

export const ROOM: Rect = { x0: -9.6, x1: 9.6, z0: -8.6, z1: 8.6 };

const SLATE = 0x5b6b70, DARK = 0x3b4245, STEEL = 0x8f989b;

/** One press at depth oz. twinPart: tag every prim with this id (for the non-interactive neighbour). */
export function press(oz: number, twinPart: PartId | null): { prims: Prim[]; blocks: Rect[] } {
  const live = !twinPart;
  const P = (id: PartId): PartId => twinPart ?? id;
  const prims: Prim[] = [];
  const box = (part: PartId, size: Vec3, pos: Vec3, color: number, extra: Partial<Extract<Prim, { kind: "box" }>> = {}) =>
    prims.push({ kind: "box", part: P(part), size, pos: [pos[0], pos[1], pos[2] + oz], color, ...extra });
  const cyl = (part: PartId, r: number, len: number, pos: Vec3, color: number, axis: "x" | "y" | "z" = "y", spin = false, extra: Partial<Extract<Prim, { kind: "cyl" }>> = {}) =>
    prims.push({ kind: "cyl", part: P(part), r, len, axis, pos: [pos[0], pos[1], pos[2] + oz], color, spin: spin && live, ...extra });
  const tube = (part: PartId, pts: Vec3[], radius: number, closed: boolean, color: number) =>
    prims.push({ kind: "tube", part: P(part), points: pts.map((p) => [p[0], p[1], p[2] + oz] as Vec3), radius, closed, color });

  // base and printing unit
  box("frame", [7.0, 0.45, 1.8], [0, 0.225, 0], DARK);
  box("frame", [2.0, 2.5, 0.14], [0.25, 1.7, 0.82], SLATE);
  box("frame", [2.0, 2.5, 0.14], [0.25, 1.7, -0.82], SLATE);
  cyl("impression", 0.42, 1.5, [0.05, 1.05, 0], STEEL, "z", true);
  cyl("blanket", 0.33, 1.5, [0.55, 1.55, 0], 0x2a3f63, "z", true);
  cyl("plate", 0.3, 1.5, [0.25, 2.15, 0], 0xc9cfd2, "z", true);
  for (const [x, y] of [[-0.2, 2.55], [0.1, 2.7], [0.4, 2.55], [0.7, 2.7]]) cyl("ink", 0.09, 1.4, [x, y, 0], 0x26292c, "z", true);
  box("ink", [0.55, 0.28, 1.5], [-0.4, 2.92, 0], 0x4a5357);
  // feeder
  box("feeder", [1.2, 0.5, 1.4], [-2.75, 0.7, 0], 0x4a5357);
  box("feeder", [1.0, 0.6, 1.1], [-2.75, 1.25, 0], 0xf4f1ea);
  box("frame", [0.1, 2.2, 0.1], [-3.35, 1.55, 0.65], SLATE);
  box("frame", [0.1, 2.2, 0.1], [-3.35, 1.55, -0.65], SLATE);
  box("suction", [1.3, 0.18, 0.18], [-2.75, 2.0, 0], SLATE);
  for (const [x, z] of [[-2.45, 0.35], [-2.45, -0.35], [-2.2, 0.35], [-2.2, -0.35]]) cyl("suction", 0.06, 0.2, [x, 1.82, z], 0xd07a2a);
  // feed table, front lays, photo eye
  box("feedtable", [1.62, 0.06, 1.2], [-1.32, 1.38, 0], 0x7d888b, { rot: [0, 0, -0.28] });
  for (const z of [-0.4, 0, 0.4]) box("feedtable", [1.62, 0.02, 0.08], [-1.31, 1.42, z], 0x2e3235, { rot: [0, 0, -0.28] });
  box("frontlays", [0.06, 0.14, 0.08], [-0.5, 1.2, 0.3], 0xf2c230);
  box("frontlays", [0.06, 0.14, 0.08], [-0.5, 1.2, -0.3], 0xf2c230);
  cyl("photoeye", 0.05, 0.14, [-0.68, 1.45, 0.5], 0x222222);
  prims.push({ kind: "sphere", part: P("photoeye"), r: 0.035, pos: [-0.68, 1.37, 0.5 + oz], color: 0xff3b30, emissive: 0x661010 });
  // vacuum
  box("vacuum", [0.6, 0.45, 0.45], [-2.75, 0.225, 1.3], 0x2f6f8f);
  cyl("vacuum", 0.16, 0.3, [-2.4, 0.25, 1.3], 0x2f6f8f, "x");
  tube("vacuum", [[-2.6, 0.45, 1.3], [-2.55, 1.2, 1.05], [-2.6, 2.15, 0.4], [-2.7, 2.1, 0.1]], 0.035, false, 0x1c1c1c);
  // delivery
  box("delivery", [1.2, 0.5, 1.4], [2.75, 0.7, 0], 0x4a5357);
  box("delivery", [1.0, 0.35, 1.1], [2.75, 1.12, 0], 0xefe9dc);
  box("delivery", [2.2, 0.08, 0.08], [1.75, 2.15, 0.7], SLATE);
  box("delivery", [2.2, 0.08, 0.08], [1.75, 2.15, -0.7], SLATE);
  box("delivery", [0.1, 1.9, 0.1], [3.35, 1.4, 0.65], SLATE);
  box("delivery", [0.1, 1.9, 0.1], [3.35, 1.4, -0.65], SLATE);
  // guard + interlock
  box("guard", [1.9, 1.8, 0.03], [0.25, 1.75, 0.95], 0x9fd3e6, { glass: true });
  box("interlock", [0.12, 0.2, 0.1], [1.27, 2.4, 0.97], 0xf2c230);
  box("interlock", [0.05, 0.08, 0.05], [1.16, 2.4, 1.0], 0x2e3235);
  // drive
  cyl("motor", 0.26, 0.65, [1.45, 0.75, -1.3], 0x2f6f8f, "z");
  box("motor", [0.5, 0.2, 0.6], [1.45, 0.4, -1.3], DARK);
  cyl("motor", 0.12, 0.08, [1.45, 0.75, -0.92], 0x9aa3a6, "z");
  cyl("frame", 0.3, 0.08, [0.05, 1.05, -0.92], 0x9aa3a6, "z");
  tube("belt", ([[1.45, 0.88], [0.75, 1.17], [0.05, 1.36], [-0.27, 1.05], [0.05, 0.74], [0.75, 0.68], [1.45, 0.62], [1.58, 0.75]] as [number, number][]).map(([x, y]) => [x, y, -0.92] as Vec3), 0.025, true, 0x1a1a1a);
  // electrical cabinet
  box("cabinet", [1.0, 1.9, 0.5], [-0.7, 0.95, -1.6], 0x9aa3a6);
  box("cabinet", [0.04, 0.3, 0.04], [-0.3, 1.0, -1.33], 0x2e3235);
  for (const y of [1.5, 1.6, 1.7]) box("cabinet", [0.5, 0.025, 0.01], [-0.8, y, -1.345], 0x6d7578);
  // HMI pedestal
  cyl("hmi", 0.04, 1.3, [-1.55, 0.65, 1.5], SLATE);
  box("hmi", [0.62, 0.44, 0.08], [-1.55, 1.45, 1.5], 0x2a3137, { rot: [-0.35, 0, 0] });
  box("hmi", [0.54, 0.36, 0.01], [-1.55, 1.457, 1.545], 0x111111, { rot: [-0.35, 0, 0], emissive: live ? 0x1f6f99 : 0x0d3a52, role: live ? "screen" : undefined });
  // tower light
  cyl("stacklight", 0.025, 0.9, [3.35, 2.75, 0.65], SLATE);
  cyl("stacklight", 0.07, 0.14, [3.35, 3.28, 0.65], 0x8a1a12, "y", false, { role: live ? "lightRed" : undefined });
  cyl("stacklight", 0.07, 0.14, [3.35, 3.42, 0.65], 0x8a6a12, "y", false, { role: live ? "lightAmber" : undefined });
  cyl("stacklight", 0.07, 0.14, [3.35, 3.56, 0.65], 0x1d6b3a, "y", false, { role: live ? "lightGreen" : undefined });

  const blocks: Rect[] = [
    { x0: -3.45, x1: 3.45, z0: oz - 0.95, z1: oz + 1.0 },
    { x0: -1.25, x1: -0.15, z0: oz - 1.9, z1: oz - 1.3 },
    { x0: 1.1, x1: 1.8, z0: oz - 1.65, z1: oz - 0.95 },
    { x0: -3.1, x1: -2.2, z0: oz + 1.0, z1: oz + 1.6 },
    { x0: -1.7, x1: -1.4, z0: oz + 1.35, z1: oz + 1.65 },
  ];
  return { prims, blocks };
}

export function shopFloor(): { prims: Prim[]; blocks: Rect[] } {
  const a = press(0, null);
  const b = press(-5.2, "press2");
  const prims: Prim[] = [...a.prims, ...b.prims];
  const WALL = 0xd6d3cb;
  prims.push(
    { kind: "box", part: null, size: [19.4, 5, 0.2], pos: [0, 2.5, -8.8], color: WALL, role: "wall" },
    { kind: "box", part: null, size: [19.4, 5, 0.2], pos: [0, 2.5, 8.8], color: WALL, role: "wall" },
    { kind: "box", part: null, size: [0.2, 5, 17.8], pos: [-9.8, 2.5, 0], color: WALL, role: "wall" },
    { kind: "box", part: null, size: [0.2, 5, 17.8], pos: [9.8, 2.5, 0], color: WALL, role: "wall" },
    { kind: "box", part: null, size: [19.4, 1.2, 0.05], pos: [0, 0.6, -8.68], color: 0x6d7a7f, role: "wall" },
    { kind: "box", part: null, size: [2.4, 1.2, 0.04], pos: [6.5, 2.2, -8.66], color: 0x2f6f8f, role: "wall" },
    // tool bench
    { kind: "box", part: "bench", size: [2.0, 0.9, 0.8], pos: [-6.6, 0.45, 3.6], color: 0x7a5a3a },
    { kind: "box", part: "bench", size: [0.6, 0.3, 0.35], pos: [-6.9, 1.05, 3.6], color: 0xc4372a },
    { kind: "box", part: "bench", size: [0.25, 0.08, 0.15], pos: [-6.2, 0.94, 3.5], color: 0xf2c230 },
    { kind: "box", part: "bench", size: [0.3, 0.02, 0.08], pos: [-6.0, 0.91, 3.8], color: 0x9aa3a6 },
  );
  return { prims, blocks: [...a.blocks, ...b.blocks, { x0: -7.65, x1: -5.55, z0: 3.15, z1: 4.05 }] };
}

/** Yellow walkway lines around press 1: [width, depth, x, z] */
export const STRIPES: [number, number, number, number][] = [
  [8.4, 0.08, 0, 2.1], [8.4, 0.08, 0, -2.3], [0.08, 4.4, -4.2, -0.1], [0.08, 4.4, 4.2, -0.1],
];

export const SPAWN = { x: 0.3, z: 5.2, yaw: 0, pitch: -0.14 };
export const EYE = 1.65;

/** Rough centre of a part, from its prims' positions (good enough to walk to and to aim at). */
export function partCenter(prims: Prim[], part: PartId): Vec3 | null {
  const ps = prims.filter((p) => p.part === part);
  if (!ps.length) return null;
  const s = ps.reduce<Vec3>((a, p) => {
    const pos = p.kind === "tube" ? p.points[Math.floor(p.points.length / 2)] : p.pos;
    return [a[0] + pos[0], a[1] + pos[1], a[2] + pos[2]];
  }, [0, 0, 0]);
  return [s[0] / ps.length, s[1] / ps.length, s[2] / ps.length];
}
