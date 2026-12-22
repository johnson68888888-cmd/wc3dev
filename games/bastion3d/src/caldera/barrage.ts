// The volley: his shoulders spit lumps of burning mountain. Each hangs at the top of its arc, then slams down, throws a
// crown of melt off the hole and leaves a broken lip round a pool. Every piece is placed from the cast's age.
import * as T from 'three/webgpu';
import { BOLIDE, CAST_TIME, landing, MOUNTAIN_LORD, TARGETS } from '../data/caldera.ts';
import { dice } from '../fx/cards.ts';
import { clamp, ease, heave } from '../scar/gestures.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { CRATER_REACH } from './caldera-marks.ts';
import { gobs, PULL, throwRock, throwSparks } from './thrown.ts';

const S = MOUNTAIN_LORD.sc;
/** Bolides leave the furnace on his shoulder (metres, boss-local) and climb `arc` above the straight line. */
const MUZZLE = { x: 0.23 * S, y: 0.86 * S, z: 0.02 * S, arc: 4.2 };
/** Share of the flight spent climbing; he hangs the stone up there, then it comes down like a hammer. */
const CLIMB = 0.52;

const trail = new T.Vector3();
const stone = new T.Vector3();

/** Where stone `k` is `fall` 0..1 of the way from the shoulder to boss-local (x, z), in `stone`. */
function aloft(f: CalderaFire, x: number, z: number, fall: number, k: number): T.Vector3 {
  const u = fall < CLIMB ? 0.5 * (1 - (1 - fall / CLIMB) ** 2.4) : 0.5 + 0.5 * ((fall - CLIMB) / (1 - CLIMB)) ** 2.2;
  const side = k & 1 ? MUZZLE.x : -MUZZLE.x;
  const foot = f.at(0, 0).y;
  const to = f.at(x, z).y + 0.4;
  const p = f.at(side + (x - side) * u, MUZZLE.z + (z - MUZZLE.z) * u);
  return stone.set(p.x, (foot + MUZZLE.y) * (1 - u) + to * u + MUZZLE.arc * 4 * u * (1 - u), p.z);
}

function bolide(f: CalderaFire, x: number, z: number, fall: number, k: number) {
  trail.copy(aloft(f, x, z, Math.max(0, fall - 0.03), k));
  const { x: px, y: py, z: pz } = aloft(f, x, z, fall, k);
  trail.set(trail.x - px, trail.y - py, trail.z - pz);
  const speed = trail.length();
  if (speed > 0.001) trail.divideScalar(speed);
  else trail.set(0, 1, 0);
  f.bomb.fall.value.copy(trail).negate();
  const rush = clamp(speed / 1.1);
  const grown = clamp(fall * 9);
  const spin = fall * 5 + k;
  const size = 2.05 * grown;
  f.bomb.push(px, py, pz, size, size, size, spin, spin * 1.3, k, 1.3);
  // flames wrap the stone and stream out behind it the faster it goes
  for (let i = 0; i < 9; i++) {
    const back = i < 3 ? -0.75 : (i - 3) * 0.55 * rush;
    const a = i * 2.4 + k;
    const r = i < 3 ? 0.12 : 0.34;
    const long = (i < 3 ? 3.2 : 2.4) * (0.5 + 0.6 * rush) * (0.85 + 0.15 * Math.sin(fall * 40 + i * 2)) * grown;
    const x0 = px + trail.x * back + Math.cos(a) * r;
    const z0 = pz + trail.z * back + Math.sin(a) * r;
    f.flame(x0, py + trail.y * back, z0, long, 1.4 - i * 0.07, a * 3, i < 3 ? 0.7 : 0.45, trail);
  }
  f.spark(px, py, pz, 4, 0.34, 0.2);
  shed(f, x, z, fall, k);
}

/** Soot and dripping melt stay where they were shed while the stone goes on. */
function shed(f: CalderaFire, x: number, z: number, fall: number, k: number) {
  for (let i = 0; i < 18; i++) {
    const was = (i + 0.5) / 18;
    const a = (fall - was) * BOLIDE.fall * CAST_TIME.Barrage;
    if (a <= 0) continue;
    const { x: wx, y: wy, z: wz } = aloft(f, x, z, was, k);
    f.smoke(wx, wy + a * 0.7, wz, 0.9 + a * 2.4, i + k * 7, a / 0.95);
    if (i & 1) f.melt.gob(wx, wy - 0.5 * PULL * a * a, wz, 0, -PULL * a, 0, 0.14 + 0.16 * dice(i, 51), 1 - a);
  }
}

function crater(f: CalderaFire, x: number, z: number, a: number, k: number, phase: number) {
  if (a <= 0 || a > 2.6) return;
  const p = f.at(x, z);
  const { x: wx, y: wy, z: wz } = p;
  f.spark(wx, wy + 0.5, wz, 5.5, 1.3 * Math.exp(-a * 13), 0.6);
  // a crown of melt jumps off the hole, then a lazy second gulp from the middle
  const crown = { x: wx, z: wz, yaw: k, run: 0 };
  const r = 0.75 + 0.75 * (1 - Math.exp(-a * 9));
  f.melt.curtain({
    ...crown,
    rx: r,
    rz: r,
    high: 3.3,
    out: 1.5,
    age: a,
    rise: 0.12,
    hang: 0.16,
    fall: 0.42,
    seed: k * 5 + 2,
  });
  f.melt.curtain({
    ...crown,
    rx: 0.26,
    rz: 0.26,
    high: 3,
    out: 0.4,
    age: a - 0.42,
    rise: 0.2,
    hang: 0.08,
    fall: 0.4,
    seed: k + 30,
  });
  gobs(f, x, z, a, 24, 4.6, k + 40);
  for (let i = 0; i < 8; i++) {
    const turn = i * 2.4 + k;
    const far = CRATER_REACH * (0.12 + 0.62 * dice(i + k * 9, 61));
    const h = 1.5 * Math.exp(-a * 1.5) * clamp((a - 0.3) * 4) * (0.35 + 0.65 * dice(i + k * 9, 62));
    const q = f.at(x + Math.cos(turn) * far, z + Math.sin(turn) * far);
    f.hearth(q.x, q.y - 0.2, q.z, h * 1.4, 0.9 + h * 0.7, i * 5.1 + k, 0.4);
  }
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.05 + k;
    const r = CRATER_REACH * 0.5 + a * 0.9;
    const q = f.at(x + Math.cos(turn) * r, z + Math.sin(turn) * r);
    f.plume(q.x, q.y, q.z, 3.4 * (1 - Math.exp(-a * 7)), 1.5 + a, i * 2.3 + k, a / (0.75 + 0.3 * dice(i, 63)));
  }
  for (let i = 0; i < 5; i++) {
    const q = f.at(x + Math.cos(i * 1.9) * 0.8, z + Math.sin(i * 1.9) * 0.8);
    f.smoke(q.x, q.y + 0.8 + a * (1.4 + i * 0.3), q.z, 1.7 + a * 1.7, i * 3.3 + k, a / 1.9);
  }
  lip(f, x, z, a, k, phase);
  throwRock(f, x, z, a, 15, 0.5, 4.8, k + 3);
  throwSparks(f, x, z, a, 34, 7.5, k + 5);
}

/** Broken floor pushed up round a hole. */
function lip(f: CalderaFire, x: number, z: number, a: number, k: number, phase: number) {
  const rise = heave(clamp(a / 0.16)) * (1 - ease(clamp((phase - 0.88) / 0.11)));
  for (let i = 0; i < 17; i++) {
    const turn = (i / 17) * Math.PI * 2 + (dice(i + k * 5, 64) - 0.5) * 0.8;
    const r = CRATER_REACH * (0.6 + 0.36 * dice(i + k * 5, 65));
    const big = 0.4 + 1.1 * dice(i + k * 5, 66) ** 2;
    const high = 0.35 + 0.6 * big;
    const p = f.at(x + Math.sin(turn) * r, z + Math.cos(turn) * r);
    const y = p.y - high * 0.6 + high * 0.75 * rise;
    const yaw = f.yaw + turn + (dice(i + k, 67) - 0.5) * 1.2;
    const roll = (dice(i + k, 68) - 0.5) * 0.9;
    const heat = 0.9 * Math.exp(-a * 1.1);
    f.rock.push(p.x, y, p.z, big * 1.5, high * 1.5, big * 0.6, yaw, (0.5 + 0.5 * dice(i, 69)) * rise, roll, heat);
  }
}

/** Draws the volley `phase` of the way through the cast, and its three warnings. */
export function drawBarrage(f: CalderaFire, phase: number): void {
  const length = CAST_TIME.Barrage;
  for (let i = 0; i < TARGETS.length; i++) {
    const x = TARGETS[i].x * S;
    const z = TARGETS[i].z * S;
    const since = phase - landing(i);
    const zone = f.scorch.zones[i];
    zone.set(x, z, CRATER_REACH, 0);
    zone.tell(1 + since / BOLIDE.warning, Math.min((since + BOLIDE.warning) * 14, 1 - since * 6));
    const fall = 1 + since / BOLIDE.fall;
    if (fall > 0 && fall < 1) bolide(f, x, z, fall, i);
    else crater(f, x, z, since * length, i, phase);
  }
}
