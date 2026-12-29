"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useCallback, useEffect, useMemo, useRef, type ElementRef, type MutableRefObject, type RefObject } from "react";
import * as THREE from "three";
import { EYE, ROOM, SPAWN, STRIPES, partCenter, shopFloor, type Prim } from "@/lib/twin/geometry";
import { Nav, wrapAngle, yawTo, type Pt } from "@/lib/twin/nav";
import { PARTS, type PartId } from "@/lib/twin/parts";

/** Mutable state the trainer writes and the scene reads every frame (no re-render needed). */
export interface TwinVisual {
  running: boolean;
  alarm: boolean;
  glowing: PartId[];
  selected: PartId | null;
}

/** What the trainer can ask the scene to do. */
export interface TwinApi {
  goTo(part: PartId): void;
  reset(): void;
  lockMouse(): void;
}

/** walk = first person at eye height. overview = orbit around the floor from above. */
export type View = "walk" | "overview";

/** Seconds the camera takes to fly between the two views. */
const BLEND_SECS = 0.9;
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const FLOOR = shopFloor();
const NAV = new Nav(ROOM, FLOOR.blocks);
const GLOW = new THREE.Color(0xf2c230);
const SEL = new THREE.Color(0x3aa0ff);
const BG = "#e9e8e4";

export function center(part: PartId): THREE.Vector3 | null {
  const c = partCenter(FLOOR.prims, part);
  return c ? new THREE.Vector3(...c) : null;
}

export default function ShopFloorScene(props: {
  visual: MutableRefObject<TwinVisual>;
  apiRef: MutableRefObject<TwinApi | null>;
  arrowRef: RefObject<HTMLDivElement | null>;
  selected: PartId | null;
  view: View;
  onPick: (part: PartId) => void;
  wantsGuard: () => boolean;
  onLockChange?: (locked: boolean) => void;
}) {
  return (
    <Canvas camera={{ fov: 70, near: 0.05, far: 80, position: [SPAWN.x, EYE, SPAWN.z] }} dpr={[1, 2]} style={{ touchAction: "none" }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 16, 34]} />
      <hemisphereLight args={[0xffffff, 0x8a8780, 0.85]} />
      <directionalLight position={[4, 9, 6]} intensity={0.75} />
      <directionalLight position={[-6, 4, -4]} intensity={0.3} />
      <World {...props} />
    </Canvas>
  );
}

function World({ visual, apiRef, arrowRef, selected, view, onPick, wantsGuard, onLockChange }: Parameters<typeof ShopFloorScene>[0]) {
  const walkTo = useRef<(p: Pt, face: THREE.Vector3 | null) => void>(() => {});

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return; // that was a drag to look, not a click
    const hits = e.intersections.filter((h) => h.object.userData.floor || h.object.userData.part);
    const guardOk = wantsGuard();
    const hit = hits.find((h) => h.object.userData.floor || h.object.userData.part !== "guard" || guardOk) ?? hits[0];
    if (!hit) return;
    if (hit.object.userData.floor) {
      // from above the whole floor is in reach; on foot, only walk to what is near
      if (view === "overview" || hit.distance < 14) walkTo.current({ x: hit.point.x, z: hit.point.z }, null);
      return;
    }
    onPick(hit.object.userData.part as PartId);
  };

  const sel = selected ? center(selected) : null;

  return (
    <>
      <group onClick={handleClick}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} userData={{ floor: true }}>
          <planeGeometry args={[ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0]} />
          <meshStandardMaterial color={0xa8a59d} roughness={1} />
        </mesh>
        {FLOOR.prims.map((p, i) => <PrimMesh key={i} p={p} visual={visual} />)}
      </group>
      <gridHelper args={[19, 19, 0x8a877f, 0x8a877f]} position={[0, 0.003, 0]} />
      {STRIPES.map(([w, d, x, z], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.006, z]}>
          <planeGeometry args={[w, d]} />
          <meshBasicMaterial color={0xf2c230} />
        </mesh>
      ))}
      {selected && sel && (
        <Html position={[sel.x, sel.y + 0.35, sel.z]} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className="part-tag">
            <b>{PARTS[selected].name}</b>
            <span>{PARTS[selected].about}</span>
          </div>
        </Html>
      )}
      <Player visual={visual} apiRef={apiRef} arrowRef={arrowRef} walkToRef={walkTo} view={view} onLockChange={onLockChange} />
    </>
  );
}

function PrimMesh({ p, visual }: { p: Prim; visual: MutableRefObject<TwinVisual> }) {
  const ref = useRef<THREE.Mesh>(null);
  const base = useMemo(() => new THREE.Color("emissive" in p && p.emissive ? p.emissive : 0x000000), [p]);
  const geometry = useMemo<THREE.BufferGeometry>(() => {
    switch (p.kind) {
      case "box": return new THREE.BoxGeometry(...p.size);
      case "cyl": return new THREE.CylinderGeometry(p.r, p.r, p.len, 40);
      case "sphere": return new THREE.SphereGeometry(p.r, 16, 12);
      case "tube": return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.points.map((v) => new THREE.Vector3(...v)), p.closed), 60, p.radius, 8, p.closed);
    }
  }, [p]);
  const rotation = useMemo<[number, number, number]>(() => {
    if (p.kind === "box" && p.rot) return p.rot;
    if (p.kind === "cyl") return p.axis === "z" ? [Math.PI / 2, 0, 0] : p.axis === "x" ? [0, 0, Math.PI / 2] : [0, 0, 0];
    return [0, 0, 0];
  }, [p]);
  const role = p.kind === "box" || p.kind === "cyl" ? p.role : undefined;
  // a wall is hidden while the camera is outside it, so the overview can look in from any side
  const wall = useMemo(() => {
    if (role !== "wall" || p.kind === "tube") return null;
    const [x, , z] = p.pos;
    return Math.abs(z) > Math.abs(x) ? { axis: "z" as const, sign: Math.sign(z), at: Math.abs(z) - 0.2 } : { axis: "x" as const, sign: Math.sign(x), at: Math.abs(x) - 0.2 };
  }, [p, role]);

  useFrame(({ clock, camera }) => {
    const m = ref.current;
    if (!m) return;
    if (wall) { m.visible = camera.position[wall.axis] * wall.sign < wall.at; return; }
    const mat = m.material as THREE.MeshStandardMaterial;
    const v = visual.current;
    const t = clock.elapsedTime * 1000;
    const blink = Math.sin(t / 180) > 0;
    // spinning about the cylinder's own axis: y is applied before the x tilt (Euler XYZ)
    if (p.kind === "cyl" && p.spin && v.running) m.rotation.y += 0.08;
    if (role === "screen") { mat.emissive.set(v.alarm ? (blink ? 0xb3261e : 0x3a0b08) : v.running ? 0x1f8f55 : 0x1f6f99); return; }
    if (role === "lightRed") { mat.emissive.set(v.alarm && blink ? 0xff2a1a : 0x000000); return; }
    if (role === "lightGreen") { mat.emissive.set(v.running ? 0x22dd66 : 0x000000); return; }
    if (p.part && p.part === v.selected) mat.emissive.copy(SEL).multiplyScalar(0.45);
    else if (p.part && v.glowing.includes(p.part)) mat.emissive.copy(GLOW).multiplyScalar(0.25 + 0.25 * Math.sin(t / 220));
    else mat.emissive.copy(base);
  });

  const glass = p.kind === "box" && p.glass;
  return (
    <mesh ref={ref} geometry={geometry} position={p.kind === "tube" ? [0, 0, 0] : p.pos} rotation={rotation} userData={{ part: p.part }}>
      <meshStandardMaterial color={p.color} roughness={0.6} metalness={glass ? 0 : 0.15} transparent={glass} opacity={glass ? 0.3 : 1} emissive={base} />
    </mesh>
  );
}

const KEYMAP: Record<string, string> = {
  KeyW: "f", ArrowUp: "f", KeyS: "b", ArrowDown: "b", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r",
  ShiftLeft: "run", ShiftRight: "run", KeyQ: "tl", KeyE: "tr",
};

/** Keys pressed by the on-screen pad (touch). The pad writes here; the player reads it. */
export const padKeys = new Set<string>();

function Player({ visual, apiRef, arrowRef, walkToRef, view, onLockChange }: {
  visual: MutableRefObject<TwinVisual>;
  apiRef: MutableRefObject<TwinApi | null>;
  arrowRef: RefObject<HTMLDivElement | null>;
  walkToRef: MutableRefObject<(p: Pt, face: THREE.Vector3 | null) => void>;
  view: View;
  onLockChange?: (locked: boolean) => void;
}) {
  const { camera, gl } = useThree();
  const pl = useRef({ ...SPAWN });
  const keys = useRef(new Set<string>());
  const walk = useRef<{ pts: Pt[]; face: THREE.Vector3 | null } | null>(null);
  const goal = useRef<{ yaw: number | null; pitch: number | null }>({ yaw: null, pitch: null });
  const marker = useRef<THREE.Mesh>(null);
  const avatar = useRef<THREE.Group>(null);

  // Overview: OrbitControls drive a virtual camera; the real camera blends between
  // the eye-height pose and that one, so switching views is a flight, not a cut.
  const viewRef = useRef(view);
  viewRef.current = view;
  const orbitCam = useMemo(() => new THREE.PerspectiveCamera(), []);
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  const blend = useRef(0); // 0 = walk, 1 = overview
  const focus = useRef<THREE.Vector3 | null>(null); // where the overview is gliding to
  const tmp = useMemo(() => ({
    euler: new THREE.Euler(0, 0, 0, "YXZ"), walkQ: new THREE.Quaternion(), walkP: new THREE.Vector3(),
    dir: new THREE.Vector3(), step: new THREE.Vector3(),
  }), []);

  /** Put the overview camera above and behind where the trainee stands, looking where they look. */
  const frameOverview = useCallback(() => {
    const p = pl.current, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const target = new THREE.Vector3(clamp(p.x + fx * 2.5, ROOM.x0 + 1, ROOM.x1 - 1), 1, clamp(p.z + fz * 2.5, ROOM.z0 + 1, ROOM.z1 - 1));
    orbitCam.position.set(p.x - fx * 5.5, 6.5, p.z - fz * 5.5);
    orbitCam.lookAt(target);
    const c = controls.current;
    if (c) { c.target.copy(target); c.update(); }
  }, [orbitCam]);

  useEffect(() => { camera.rotation.order = "YXZ"; }, [camera]);

  useEffect(() => {
    if (view === "overview") {
      // only re-frame from a standing start; mid-flight, keep the pose we are flying to
      if (blend.current < 0.05) frameOverview();
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock();
    } else {
      focus.current = null;
      // land facing the way the overview was looking, so the flight down keeps your bearings
      const c = controls.current;
      if (c && blend.current > 0.95) {
        const d = new THREE.Vector3().subVectors(c.target, orbitCam.position);
        goal.current = { yaw: Math.atan2(-d.x, -d.z), pitch: SPAWN.pitch };
      }
    }
  }, [view, frameOverview, gl, orbitCam]);

  useEffect(() => {
    const el = gl.domElement;
    const cancelWalk = () => { walk.current = null; goal.current = { yaw: null, pitch: null }; if (marker.current) marker.current.visible = false; };
    const startWalk = (p: Pt, face: THREE.Vector3 | null) => {
      const pts = NAV.route(pl.current.x, pl.current.z, p.x, p.z);
      if (!pts) return;
      walk.current = { pts, face };
      if (marker.current) { marker.current.position.set(p.x, 0.01, p.z); marker.current.visible = true; }
    };
    walkToRef.current = startWalk;

    const typing = (t: EventTarget | null) => t instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName);
    const down = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const k = KEYMAP[e.code];
      if (!k) return;
      keys.current.add(k); cancelWalk();
      if (e.code.startsWith("Arrow")) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { const k = KEYMAP[e.code]; if (k) keys.current.delete(k); };
    const blur = () => keys.current.clear();

    let drag: { x: number; y: number } | null = null;
    // in overview, dragging belongs to the orbit controls
    const pdown = (e: PointerEvent) => { if (viewRef.current === "walk" && document.pointerLockElement !== el) drag = { x: e.clientX, y: e.clientY }; };
    const pmove = (e: PointerEvent) => {
      if (document.pointerLockElement === el) {
        pl.current.yaw -= e.movementX * 0.0025;
        pl.current.pitch = Math.max(-1.2, Math.min(1.1, pl.current.pitch - e.movementY * 0.0025));
        goal.current = { yaw: null, pitch: null };
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      // grab-the-world look, like Street View
      pl.current.yaw += dx * 0.004;
      pl.current.pitch = Math.max(-1.2, Math.min(1.1, pl.current.pitch + dy * 0.004));
      goal.current = { yaw: null, pitch: null };
    };
    const pup = () => { drag = null; };
    const lockChange = () => onLockChange?.(document.pointerLockElement === el);

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    el.addEventListener("pointerdown", pdown);
    window.addEventListener("pointermove", pmove);
    window.addEventListener("pointerup", pup);
    document.addEventListener("pointerlockchange", lockChange);

    apiRef.current = {
      goTo(part) {
        const c = center(part);
        if (!c) return;
        const spot = NAV.viewSpot({ x: c.x, z: c.z }, pl.current);
        if (spot) startWalk(spot, c);
        if (viewRef.current === "overview") focus.current = c.clone();
      },
      reset() {
        Object.assign(pl.current, SPAWN); cancelWalk();
        if (viewRef.current === "overview") frameOverview();
      },
      lockMouse() {
        if (viewRef.current !== "walk") return;
        try {
          const r = el.requestPointerLock() as unknown as Promise<void> | undefined;
          r?.catch?.(() => onLockChange?.(false));
        } catch { onLockChange?.(false); }
      },
    };
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", pdown);
      window.removeEventListener("pointermove", pmove);
      window.removeEventListener("pointerup", pup);
      document.removeEventListener("pointerlockchange", lockChange);
      apiRef.current = null;
    };
  }, [gl, apiRef, walkToRef, onLockChange, frameOverview]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const p = pl.current;
    const ov = viewRef.current === "overview";
    const oc = controls.current;
    const k = new Set([...keys.current, ...padKeys]);
    if (ov) { k.delete("tl"); k.delete("tr"); } // turning is the orbit's job up there
    if (k.size) { walk.current = null; if (marker.current) marker.current.visible = false; }
    const speed = k.has("run") ? 4.2 : 2.2;
    if (k.has("tl")) p.yaw += 1.8 * dt;
    if (k.has("tr")) p.yaw -= 1.8 * dt;
    const f = (k.has("f") ? 1 : 0) - (k.has("b") ? 1 : 0);
    const s = (k.has("r") ? 1 : 0) - (k.has("l") ? 1 : 0);
    // on foot, W is where you face; from above, W is "up the screen"
    let heading = p.yaw;
    if (ov && oc) { tmp.dir.subVectors(oc.target, orbitCam.position); heading = Math.atan2(-tmp.dir.x, -tmp.dir.z); }
    let dx = 0, dz = 0;
    if (f || s) {
      const n = Math.hypot(f, s);
      dx = ((-Math.sin(heading) * f + Math.cos(heading) * s) / n) * speed * dt;
      dz = ((-Math.cos(heading) * f - Math.sin(heading) * s) / n) * speed * dt;
      if (ov) goal.current.yaw = Math.atan2(-dx, -dz); // the avatar turns to face where it walks
    } else if (walk.current) {
      const w = walk.current, tgt = w.pts[0], last = w.pts.length === 1;
      const vx = tgt.x - p.x, vz = tgt.z - p.z, d = Math.hypot(vx, vz);
      if (d < 0.05) {
        w.pts.shift();
        if (!w.pts.length) {
          if (w.face) goal.current = { yaw: yawTo(p, { x: w.face.x, z: w.face.z }), pitch: Math.atan2(w.face.y - EYE, Math.hypot(w.face.x - p.x, w.face.z - p.z)) };
          walk.current = null;
          if (marker.current) marker.current.visible = false;
        }
      } else {
        const step = Math.min(d, 2.6 * dt);
        dx = (vx / d) * step; dz = (vz / d) * step;
        goal.current.yaw = last && w.face && d < 1.2 ? yawTo(p, { x: w.face.x, z: w.face.z }) : yawTo(p, tgt);
      }
    }
    let moved = false;
    if (dx && !NAV.blocked(p.x + dx, p.z)) { p.x += dx; moved = true; }
    if (dz && !NAV.blocked(p.x, p.z + dz)) { p.z += dz; moved = true; }
    if (walk.current && (dx || dz) && !moved) { walk.current = null; if (marker.current) marker.current.visible = false; }
    const g = goal.current;
    if (g.yaw !== null) { const dl = wrapAngle(g.yaw - p.yaw); p.yaw += dl * Math.min(1, dt * 5); if (Math.abs(dl) < 0.002) g.yaw = null; }
    if (g.pitch !== null) { const dl = g.pitch - p.pitch; p.pitch += dl * Math.min(1, dt * 5); if (Math.abs(dl) < 0.002) g.pitch = null; }

    // overview: glide toward a guided target, and keep the orbit centre inside the room
    if (oc) {
      if (ov && focus.current) {
        const st = tmp.step.subVectors(focus.current, oc.target).multiplyScalar(Math.min(1, dt * 3));
        oc.target.add(st); orbitCam.position.add(st);
        if (st.lengthSq() < 1e-6) focus.current = null;
      }
      oc.target.set(clamp(oc.target.x, ROOM.x0, ROOM.x1), clamp(oc.target.y, 0.2, 3), clamp(oc.target.z, ROOM.z0, ROOM.z1));
    }

    // camera: blend from eye height to the overview pose and back
    const want = ov ? 1 : 0;
    blend.current += clamp(want - blend.current, -dt / BLEND_SECS, dt / BLEND_SECS);
    const e = smooth(blend.current);
    const bob = !ov && (f || s || walk.current) ? Math.sin(clock.elapsedTime * 7) * 0.02 : 0;
    tmp.walkP.set(p.x, EYE + bob, p.z);
    tmp.walkQ.setFromEuler(tmp.euler.set(p.pitch, p.yaw, 0));
    if (e <= 0) {
      camera.position.copy(tmp.walkP);
      camera.quaternion.copy(tmp.walkQ);
    } else {
      camera.position.lerpVectors(tmp.walkP, orbitCam.position, e);
      camera.position.y += Math.sin(e * Math.PI) * 0.8; // arc up and over, not through, what is behind you
      camera.quaternion.slerpQuaternions(tmp.walkQ, orbitCam.quaternion, e);
    }

    // you, seen from above (hidden near eye height so it never fills the screen)
    const av = avatar.current;
    if (av) { av.visible = e > 0.3; av.position.set(p.x, 0, p.z); av.rotation.y = p.yaw; }
    if (marker.current) (marker.current.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.35 * Math.sin(clock.elapsedTime * 5);

    // "Look here" badge: which way to turn the view, and how far you are from the part
    const el = arrowRef.current;
    const target = visual.current.glowing[0];
    const c = target ? center(target) : null;
    if (el) {
      if (c) {
        camera.getWorldDirection(tmp.dir);
        const camYaw = Math.atan2(-tmp.dir.x, -tmp.dir.z);
        const rel = wrapAngle(yawTo({ x: camera.position.x, z: camera.position.z }, { x: c.x, z: c.z }) - camYaw);
        el.hidden = false;
        el.style.setProperty("--turn", `${(-rel * 180) / Math.PI}deg`);
        el.dataset.dist = `${Math.hypot(c.x - p.x, c.z - p.z).toFixed(1)} m`;
      } else el.hidden = true;
    }
  });

  return (
    <>
      <mesh ref={marker} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.18, 0.26, 32]} />
        <meshBasicMaterial color={0xf2c230} transparent opacity={0.9} />
      </mesh>
      <group ref={avatar} visible={false}>
        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.2, 0.24, 1.25, 20]} />
          <meshStandardMaterial color={0xf2c230} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.55, 0]}>
          <sphereGeometry args={[0.17, 20, 14]} />
          <meshStandardMaterial color={0xf2c230} roughness={0.7} />
        </mesh>
        {/* visor and ground arrow show which way you face */}
        <mesh position={[0, 1.57, -0.15]}>
          <boxGeometry args={[0.22, 0.07, 0.08]} />
          <meshStandardMaterial color={0x1a1c1e} />
        </mesh>
        <mesh position={[0, 0.02, -0.5]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <circleGeometry args={[0.2, 3]} />
          <meshBasicMaterial color={0x1a1c1e} />
        </mesh>
      </group>
      <OrbitControls
        ref={controls}
        camera={orbitCam}
        domElement={gl.domElement}
        enabled={view === "overview"}
        enableDamping
        dampingFactor={0.12}
        minDistance={2}
        maxDistance={22}
        minPolarAngle={0.05}
        maxPolarAngle={1.45}
        screenSpacePanning={false}
      />
    </>
  );
}
