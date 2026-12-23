// What clings to a machine while it moves: footfalls, gathering light before a skill, blades in the hand, wakes of
// wings, and the fall of a star.
import * as T from 'three/webgpu';
import { isForm } from '../data/sky-boss.ts';
import type { UnitId } from '../data/sky-units.ts';
import { unitClip } from '../data/sky-units.ts';
import { dice } from '../fx/dice.ts';
import { CAM, camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { emperorAura } from './boss-aura.ts';
import type { Emperor } from './emperor.ts';
import type { Fighter } from './fighter.ts';
import type { Body, Crew } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, GREY } from './tones.ts';
import { crawl, PALE, voltArc } from './volt.ts';

type P3 = readonly [number, number, number];
/** Feet, how high their joints rest, and what one step weighs. */
const FEET: Partial<Record<UnitId, { bones: readonly string[]; high: number; weight: number }>> = {
  U01: { bones: ['FootR', 'FootL'], high: 0.42, weight: 0.55 },
  U05: { bones: ['TipR1', 'TipR2', 'TipL1', 'TipL2'], high: 0.32, weight: 0.2 },
  U07: { bones: ['FootFR', 'FootFL', 'FootBR', 'FootBL'], high: 0.62, weight: 1.3 },
  U08: { bones: ['PawR', 'PawL', 'PadR', 'PadL'], high: 0.55, weight: 0.85 },
  J2: { bones: ['PadR', 'PadL'], high: 0.83, weight: 1.7 },
  J3: { bones: ['PadR', 'PadL'], high: 1.05, weight: 1.7 },
};
/** Where a skill gathers its light: bones, and an offset in their axes (m). */
const CORE: Partial<Record<UnitId, readonly [bone: string, at: P3][]>> = {
  U01: [
    ['HandR', [0.15, -0.2, 0]],
    ['HandL', [0.15, -0.2, 0]],
  ],
  U03: [['Head', [0.4, -0.25, 0]]],
  U04: [['Dome', [0, -1.35, 0]]],
  U05: [['Tail5', [1.4, -0.15, 0.5]]],
  U06: [['HandR', [0.15, -0.25, 0]]],
  U07: [
    ['HandR', [0.2, -0.55, 0]],
    ['HandL', [0.2, -0.55, 0]],
  ],
  U08: [['Head', [0.9, -0.55, 0]]],
};
interface Fall {
  x: number;
  z: number;
  at: number;
  weight: number;
  seed: number;
}
const falls: Fall[] = [];
const raised = new WeakMap<Body, boolean[]>();
const spare = new T.Vector3();
const point = (o: T.Object3D, p: P3): P3 => {
  const { x, y, z } = o.localToWorld(spare.set(...p));
  return [x, y, z];
};

export function drawFighters(s: Tempest, crew: Crew): void {
  for (const [f, b] of crew.bodies) {
    b.root.updateMatrixWorld();
    walk(s, f, b);
    if (isForm(f.id) && !f.down) emperorAura(s, f as Emperor, b);
    if (f.down) wreck(s, f, b);
    else if (f.clip === 'Skill') gather(s, f, b);
    if (f.id === 'U02') wake(s, f, b);
    if (f.id === 'U06') blade(s, f, b);
    if (f.id === 'U08' && f.clip === 'Skill') comet(s, f, b);
  }
  steps(s);
}
/** A foot that comes down is felt: seen on the bones themselves, whatever the clip. */
function walk(s: Tempest, f: Fighter, b: Body): void {
  const feet = FEET[f.id];
  if (!feet) return;
  let was = raised.get(b);
  if (!was) {
    was = feet.bones.map(() => false);
    raised.set(b, was);
  }
  for (const [k, name] of feet.bones.entries()) {
    const [x, y, z] = point(b.bone(name), [0, 0, 0]);
    const up = y - groundY(x, z) - feet.high;
    if (up > 0.14) was[k] = true;
    else if (was[k] && up < 0.05) {
      was[k] = false;
      if (falls.length < 40) falls.push({ x, z, at: s.time, weight: feet.weight, seed: Math.floor(x * 31 + z * 17) });
      if (CAM.dist < 46) camShake(0.045 * feet.weight ** 2);
    }
  }
}
function steps(s: Tempest): void {
  for (let i = falls.length - 1; i >= 0; i--) {
    const { x, z, at, weight, seed } = falls[i];
    const a = s.time - at;
    if (a > 1.1 || a < 0) {
      falls.splice(i, 1);
      continue;
    }
    const y = groundY(x, z);
    const n = Math.round(4 + weight * 6);
    for (let k = 0; k < n; k++) {
      const turn = (k / n) * 6.283 + seed;
      const r = weight * (0.5 + 1.5 * (1 - Math.exp(-a * 5)));
      s.dust(
        x + Math.cos(turn) * r,
        y + 0.2 + a * 0.6,
        z + Math.sin(turn) * r,
        weight * (0.7 + a * 1.4),
        seed + k,
        0.2 + a * 0.75,
      );
      if (weight < 0.8 || a > 0.45 || k % 2) continue;
      const h = 2.4 * a * (1 + dice(seed + k, 2)) - 7 * a * a;
      if (h > 0)
        s.fire.rock.push(
          x + Math.cos(turn) * r * 1.2,
          y + h,
          z + Math.sin(turn) * r * 1.2,
          0.12,
          0.1,
          0.13,
          turn,
          a * 9,
          a * 6,
          0,
        );
    }
  }
}
/** Light and dust drawn in to the hands, the jaws or the muzzle, faster as the blow comes near. */
function gather(s: Tempest, f: Fighter, b: Body): void {
  const cores = CORE[f.id];
  const { hits = [1] } = unitClip(f.id, 'Skill');
  const due = f.id === 'U08' ? 1.45 : hits[0];
  if (!cores || f.t > due) return;
  const u = f.t / due;
  for (const [k, [name, at]] of cores.entries()) {
    const p = point(b.bone(name), at);
    s.glow(...p, 0.7 + 3 * u ** 1.5, BLUE, 0.25 + 1.1 * u * u);
    crawl(...p, 0.35 + 0.5 * u, s.time, k * 31, Math.round(2 + 7 * u), 0.3 + 0.7 * u);
    for (let i = 0; i < 12; i++) {
      const v = (f.t * (1.1 + 1.6 * u) + dice(i + k * 40, 1)) % 1;
      const turn = i * 2.4 + v * 1.6;
      const r = (1 - v) ** 1.4 * (2.4 + 1.5 * dice(i, 2));
      const y = Math.max(groundY(p[0], p[2]) + 0.1, p[1] + (dice(i, 3) - 0.6) * r * 1.3);
      s.glow(p[0] + Math.cos(turn) * r, y, p[2] + Math.sin(turn) * r, 0.16 + 0.2 * v, BLUE, 1.3 * v * u);
    }
  }
  if (f.id === 'U07' || f.id === 'U05' || f.id === 'U01') {
    // the ground feels it: grit lifts and current runs to the feet
    for (let i = 0; i < 8; i++) {
      const turn = i * 0.785 + Math.floor(f.t * 5) * 0.4;
      const r = (3.4 + 2 * dice(i, 5)) * (1 - 0.45 * u);
      const [x, z] = [f.x + Math.cos(turn) * r, f.z + Math.sin(turn) * r];
      voltArc(
        [x, groundY(x, z) + 0.1, z],
        [f.x + Math.cos(turn) * 0.8, groundY(f.x, f.z) + 0.15, f.z + Math.sin(turn) * 0.8],
        s.time,
        i * 7,
        0.35,
        u * 0.8,
      );
      const lift = ((f.t * 1.3 + dice(i, 6)) % 1) * 1.2 * u;
      s.fire.rock.push(x, groundY(x, z) + lift, z, 0.1, 0.09, 0.11, turn, f.t * 3, f.t * 2, 0.1);
    }
    camShake(0.012 * u);
  }
}
/** How the air shows at the wing tips: in level flight, in the stoop, in the pass. */
const THREADS = {
  level: { back: 2.6, up: 0, wide: 0.16, u: 0.62 },
  stoop: { back: 2.6, up: 2.4, wide: 0.16, u: 0.62 },
  pass: { back: 7, up: 0, wide: 0.55, u: 0.25 },
};
function flying(f: Fighter): keyof typeof THREADS | undefined {
  if (f.clip === 'Walk') return 'level';
  if (f.clip === 'Skill' && f.t > 1.1 && f.t < 1.75) return 'pass';
  return f.clip === 'Attack' && f.t > 0.58 && f.t < 0.9 ? 'stoop' : undefined;
}
/** Air torn off the wings: two threads in level flight, a cone round it in the pass. */
function wake(s: Tempest, f: Fighter, b: Body): void {
  const [dx, dz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  const way = flying(f);
  if (!way) return;
  const { back, up: rise, wide, u } = THREADS[way];
  for (const [name, tip] of [
    ['WingR3', [-0.25, 0.85, 0.7]],
    ['WingL3', [0.15, 0.95, -1.05]],
  ] as const) {
    const [x, y, z] = point(b.bone(name), tip);
    s.beam([x, y, z], [x - dx * back, y + rise, z - dz * back], wide, BLUE, 3, u);
  }
  if (way !== 'pass') return;
  const [x, y, z] = point(b.bone('Head'), [0.6, -0.4, 0]);
  s.glow(x, y, z, 3.6, BLUE, 1.2);
  for (let i = 0; i < 10; i++) {
    const turn = (i / 10) * 6.283 + s.time * 9;
    const [cr, up] = [Math.cos(turn) * 0.42, Math.sin(turn) * 0.42];
    s.jet(x, y, z, -dx + dz * cr, up, -dz - dx * cr, 5.4, 1.5, i % 3 ? BLUE : GREY, i, 0.3);
  }
}
/** The arbiter's sword is light: it is there only while he cuts. */
function blade(s: Tempest, f: Fighter, b: Body): void {
  const [from, to, hand] =
    f.clip === 'Skill' ? [1.68, 2.2, 'HandR'] : f.clip === 'Attack' ? [0.1, 0.72, 'HandR'] : [0.1, 0.72, 'HandL'];
  if (!['Attack', 'AttackL', 'Skill'].includes(f.clip) || f.t < from || f.t > to) return;
  const on = Math.min(1, (f.t - from) / 0.1) * Math.min(1, (to - f.t) / 0.12);
  const hilt = point(b.bone(hand), [0.12, -0.3, 0]);
  const tip = point(b.bone(hand), [0.55, -0.45 - 2.9 * on, 0]);
  s.beam(hilt, tip, 0.75, BLUE, 5, 0.12 + 0.6 * (1 - on));
  s.beam(hilt, tip, 0.28, [1.5, 1.75, 2], 8, 0.1 + 0.8 * (1 - on));
  s.glow(...hilt, 1.5, BLUE, 0.8 * on);
}
/** Wind under its wings, then the drake burns: fire streams off it all the way down, and the ground knows where. */
function comet(s: Tempest, f: Fighter, b: Body): void {
  const { x, z } = f.aim;
  if (f.t > 2.15 && f.t < 2.75) {
    const u = (f.t - 2.15) / 0.6;
    for (let k = 0; k < 2; k++)
      s.ring(x, groundY(x, z), z, 8 * (1 - 0.45 * ((u + k * 0.5) % 1)), k ? AMBER : BLUE, k, 0.25 + 0.4 * (1 - u));
  }
  if (f.t > 0.4 && f.t < 1.2)
    for (let i = 0; i < 10; i++) {
      const turn = i * 0.628;
      const r = 2 + ((f.t * 2.2 + dice(i, 1)) % 1) * 6;
      const [px, pz] = [f.x + Math.cos(turn) * r, f.z + Math.sin(turn) * r];
      s.dust(px, groundY(px, pz) + 0.5, pz, 1.6 + r * 0.25, i, 0.25 + r * 0.07);
    }
  if (f.t > 2.42 && f.t < 2.78) blaze(s, f, b);
}
function blaze(s: Tempest, f: Fighter, b: Body): void {
  const p = point(b.bone('Chest'), [0.6, -0.4, 0]);
  const [dx, dz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  s.glow(...p, 8.5, BLUE, 1.6);
  for (let i = 0; i < 9; i++) {
    const [wx, wz] = [(dice(i, 2) - 0.5) * 0.7, (dice(i, 3) - 0.5) * 0.7];
    s.jet(
      p[0],
      p[1],
      p[2],
      -dx * 0.75 + wx,
      0.8,
      -dz * 0.75 + wz,
      8 + 4 * dice(i, 4),
      3.4,
      i % 3 ? BLUE : AMBER,
      i,
      0.2,
    );
  }
}
/** The light goes out of a wreck in short circuits. */
function wreck(s: Tempest, f: Fighter, b: Body): void {
  if (f.t > 3.2) return;
  const { x, y, z } = b.root.position;
  const flick = dice(Math.floor(s.time * 9), 1) > 0.55 ? 1 : 0;
  crawl(x, y + 0.9, z, 1.2, s.time, 5, 7, flick * (1 - f.t / 3.2), PALE);
  if (f.t < 0.3) s.glow(x, y + 1.4, z, 5, AMBER, 1.3 * (1 - f.t / 0.3));
  for (let k = 0; k < 5; k++) {
    const u = (f.t * 0.45 + k / 5) % 1;
    s.fire.smoke(
      x + Math.sin(k * 2.4) * 0.8,
      y + 0.8 + u * 3.4,
      z + Math.cos(k * 2.4) * 0.8,
      1 + u * 1.8,
      k,
      0.15 + u * 0.8,
    );
  }
}
