import type { Rect } from "./geometry.ts";

export interface Pt { x: number; z: number }

/**
 * Walking rules for the first-person view: collision, A* routing around machines on a
 * 0.25 m grid with corner-cutting, and picking a spot that can see a part.
 */
export class Nav {
  readonly cell = 0.25;
  private gw: number;
  private gh: number;
  private free: Uint8Array;
  private room: Rect;
  private obstacles: Rect[];
  private radius: number;

  // no constructor parameter properties: this file also runs under node --experimental-strip-types
  constructor(room: Rect, obstacles: Rect[], radius = 0.3) {
    this.room = room;
    this.obstacles = obstacles;
    this.radius = radius;
    this.gw = Math.floor((room.x1 - room.x0) / this.cell) + 1;
    this.gh = Math.floor((room.z1 - room.z0) / this.cell) + 1;
    this.free = new Uint8Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++)
      for (let i = 0; i < this.gw; i++) this.free[j * this.gw + i] = this.blocked(this.cx(i), this.cz(j)) ? 0 : 1;
  }

  private cx = (i: number) => this.room.x0 + i * this.cell;
  private cz = (j: number) => this.room.z0 + j * this.cell;

  blocked(x: number, z: number): boolean {
    const { room: r, radius: R } = this;
    if (x < r.x0 + R || x > r.x1 - R || z < r.z0 + R || z > r.z1 - R) return true;
    return this.obstacles.some((o) => x > o.x0 - R && x < o.x1 + R && z > o.z0 - R && z < o.z1 + R);
  }

  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.08));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      if (this.blocked(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  /** Waypoints from (sx,sz) to (tx,tz), or null if unreachable. The last point is the target. */
  route(sx: number, sz: number, tx: number, tz: number): Pt[] | null {
    if (this.blocked(tx, tz)) return null;
    if (this.clear(sx, sz, tx, tz)) return [{ x: tx, z: tz }];
    const { gw, gh, free } = this;
    const near = (x: number, z: number) => {
      const i = Math.max(0, Math.min(gw - 1, Math.round((x - this.room.x0) / this.cell)));
      const j = Math.max(0, Math.min(gh - 1, Math.round((z - this.room.z0) / this.cell)));
      return j * gw + i;
    };
    const s = near(sx, sz), t = near(tx, tz);
    if (!free[t]) return null;
    const g = new Float32Array(gw * gh).fill(Infinity);
    const from = new Int32Array(gw * gh).fill(-1);
    const done = new Uint8Array(gw * gh);
    const heap = new MinHeap();
    const ti = t % gw, tj = (t / gw) | 0;
    const h = (k: number) => Math.hypot((k % gw) - ti, ((k / gw) | 0) - tj);
    g[s] = 0;
    heap.push(s, h(s));
    const DIRS: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    while (heap.size) {
      const k = heap.pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === t) break;
      const i = k % gw, j = (k / gw) | 0;
      for (const [di, dj, c] of DIRS) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= gw || nj >= gh) continue;
        const nk = nj * gw + ni;
        if (!free[nk] || done[nk]) continue;
        if (di && dj && (!free[j * gw + ni] || !free[nj * gw + i])) continue; // no corner cutting through walls
        const ng = g[k] + c;
        if (ng < g[nk]) { g[nk] = ng; from[nk] = k; heap.push(nk, ng + h(nk)); }
      }
    }
    if (!done[t]) return null;
    const pts: Pt[] = [];
    for (let k = t; k !== -1 && k !== s; k = from[k]) pts.unshift({ x: this.cx(k % gw), z: this.cz((k / gw) | 0) });
    pts.push({ x: tx, z: tz });
    // string-pull: skip to the farthest waypoint with a clear straight line
    const out: Pt[] = [];
    let ax = sx, az = sz, i = 0;
    while (i < pts.length) {
      let far = i;
      for (let k = pts.length - 1; k > i; k--) if (this.clear(ax, az, pts[k].x, pts[k].z)) { far = k; break; }
      out.push(pts[far]);
      ax = pts[far].x; az = pts[far].z; i = far + 1;
    }
    return out;
  }

  /** True when the straight line to c crosses no machine except the one c sits inside. */
  sees(x: number, z: number, c: Pt): boolean {
    const own = this.obstacles.filter((o) => c.x >= o.x0 && c.x <= o.x1 && c.z >= o.z0 && c.z <= o.z1);
    const d = Math.hypot(c.x - x, c.z - z), n = Math.ceil(d / 0.08);
    for (let k = 1; k < n; k++) {
      const t = k / n, px = x + (c.x - x) * t, pz = z + (c.z - z) * t;
      if (this.obstacles.some((o) => !own.includes(o) && px > o.x0 - 0.05 && px < o.x1 + 0.05 && pz > o.z0 - 0.05 && pz < o.z1 + 0.05)) return false;
    }
    return true;
  }

  /** A free spot near c that can see it, preferring close to the player and close to the part. */
  viewSpot(c: Pt, from: Pt): Pt | null {
    let best: (Pt & { d: number }) | null = null;
    for (const r of [1.6, 2.2, 2.9])
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, x = c.x + r * Math.cos(a), z = c.z + r * Math.sin(a);
        if (this.blocked(x, z) || !this.sees(x, z, c)) continue;
        const d = Math.hypot(x - from.x, z - from.z) * 0.5 + r;
        if (!best || d < best.d) best = { x, z, d };
      }
    return best ? { x: best.x, z: best.z } : null;
  }
}

class MinHeap {
  private a: [number, number][] = [];
  get size() { return this.a.length; }
  push(k: number, f: number) {
    const a = this.a;
    a.push([f, k]);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop(): number {
    const a = this.a, top = a[0], end = a.pop()!;
    if (a.length) {
      a[0] = end;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top[1];
  }
}

export const yawTo = (from: Pt, to: Pt) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
