// The stones: cloud boils over three marks and a coal comes through each. While his hand is up they feed on what they
// tear off the ground and swell; full grown, they are pressed down. Each throws a crown of melt off its hole and leaves
// a broken lip round a pool. Every piece is placed from the cast's age.
import * as T from 'three/webgpu';
import { BOLIDE, CAST_TIME, landing, MOUNTAIN_LORD, TARGETS } from '../data/caldera.ts';
import { CALL, throbAt } from '../data/caldera-beat.ts';
import { dice } from '../fx/cards.ts';
import { gobs, throwRock, throwSparks } from '../fx/thrown.ts';
import { clamp, ease, heave } from '../scar/gestures.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { CRATER_REACH } from './caldera-marks.ts';

const S = MOUNTAIN_LORD.sc;
/** Where a stone hangs: metres up, and how far back towards him from its mark. Across, full grown: metres. */
const SKY = { high: 8.4, back: 1.8, above: 6, size: 4.7 };
/** The craters are drawn for a two-metre stone and grow with the real one. */
const GROWN = CRATER_REACH / 2;

const trail = new T.Vector3();
const stone = new T.Vector3();
const FALL = BOLIDE.fall * CAST_TIME.Barrage;

/** Stone over boss-local (x, z), `come` 0..1 of the way out of the sky and `fall` 0..1 of the way down, in `stone`. */
function aloft(f: CalderaFire, x: number, z: number, come: number, fall: number): T.Vector3 {
  const u = fall ** 1.7;
  const p = f.at(x, z - SKY.back * (1 - u));
  return stone.set(p.x, p.y + (SKY.high + SKY.above * (1 - come) ** 3) * (1 - u) + 0.6 * u, p.z);
}

/** Black cloud boils where a stone will come through, lit by it from inside; it stays when the stone has gone. */
function omen(f: CalderaFire, x: number, z: number, age: number, k: number) {
  const a = age - CALL.rise + 0.35;
  if (a <= 0) return;
  const old = a + Math.max(0, age - CALL.press) * 0.6;
  const p = f.at(x, z - SKY.back);
  const { x: px, y, z: pz } = p;
  for (let i = 0; i < 13; i++) {
    const turn = i * 2.4 + k + old * 1.3;
    const r = SKY.size * (0.35 + 0.5 * dice(i + k * 13, 141)) * clamp(a * 2);
    const high = y + SKY.high + 1.1 + 1.5 * dice(i + k * 13, 142);
    const size = 2.6 + 1.6 * dice(i + k * 13, 143) + old * 0.5;
    f.smoke(px + Math.cos(turn) * r, high, pz + Math.sin(turn) * r, size, i * 3.7 + k, 0.08 + old * 0.3);
  }
  f.spark(px, y + SKY.high + 1, pz, 7, 0.42 * clamp(a * 2) * clamp(1 - (age - CALL.pressed) * 5), 0.15);
}

/** Rubble and embers torn off the mark climb into the stone and feed it, more and faster as it swells. */
function feed(f: CalderaFire, x: number, z: number, age: number, grown: number, k: number) {
  const { x: gx, y: gy, z: gz } = f.at(x, z);
  const top = f.at(x, z - SKY.back);
  const [tx, tz, high] = [top.x, top.z, top.y + SKY.high - gy];
  for (let i = 0; i < 38; i++) {
    const n = i + k * 38;
    const rubble = i < 12;
    // each piece leaves in its own time and never turns back
    const u = ((age - CALL.rise) * (0.75 + 0.4 * dice(n, 147)) + 0.9 * (age - CALL.rise) ** 2 + dice(n, 148)) % 1;
    const a = i * 2.4 + k + u * u * 4;
    const r = CRATER_REACH * (0.25 + 0.7 * dice(n, 149)) * (1 - u) ** 0.8;
    const px = gx + (tx - gx) * u + Math.cos(a) * r;
    const pz = gz + (tz - gz) * u + Math.sin(a) * r;
    const py = gy + 0.1 + high * u ** 1.8;
    const s = (0.18 + 0.38 * dice(n, 150) ** 2) * clamp(u * 6) * clamp((1 - u) * 5) * clamp(grown * 4);
    if (rubble) f.rock.push(px, py, pz, s, s, s, a, u * 9, u * 5, u);
    else f.spark(px, py, pz, 0.12, 4 * clamp(grown * 3) * clamp(u * 5), 0.45 + 0.4 * u, 2.4);
  }
}

function bolide(f: CalderaFire, x: number, z: number, age: number, land: number, k: number) {
  const born = CALL.rise + k * 0.09;
  const come = clamp((age - born) / 0.6);
  if (come <= 0) return;
  const grown = clamp((age - born) / (CALL.press - born));
  const fall = clamp((age - land + FALL) / FALL);
  if (fall <= 0) feed(f, x, z, age, grown, k);
  const throb = throbAt('Barrage', age);
  const { x: px, y: py, z: pz } = aloft(f, x, z, come, fall);
  trail
    .copy(f.at(x, z - SKY.back))
    .sub(f.at(x, z))
    .setY(SKY.high)
    .normalize();
  f.bomb.fall.value.copy(trail).negate();
  const rush = clamp(fall * 3);
  // it never stops growing until the hand comes down, and swells with every beat
  const size = SKY.size * (0.16 + 0.84 * grown ** 1.25) * (1 + 0.1 * dice(k, 144)) * (1 + 0.07 * throb);
  const spin = age * 0.5 + grown ** 3 * 1.3 + fall * 1.4 + k * 2;
  const strain = 0.09 * grown ** 4 * (1 - rush);
  const [jx, jy] = [Math.sin(age * 71 + k * 2) * strain, Math.sin(age * 83 + k) * strain];
  const heat = 1.02 + 0.3 * grown + 0.2 * throb + 0.2 * rush;
  f.bomb.push(px + jx, py + jy, pz, size, size, size, spin, spin * 0.7, k, heat);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + k;
    const wrap = i < 7;
    const r = size * (wrap ? 0.34 : 0.26) * Math.sqrt(dice(i, 145) * 0.7 + 0.3);
    const back = wrap ? -size * 0.22 : size * (0.1 + (i - 7) * 0.13 * rush);
    const long = (wrap ? 0.8 : 0.62) * size * (0.75 + 0.35 * throb + 1.5 * rush);
    const x0 = px + trail.x * back + Math.cos(a) * r;
    const z0 = pz + trail.z * back + Math.sin(a) * r;
    f.flame(x0, py + trail.y * back, z0, long, size * 0.42, a * 3, wrap ? 0.5 : 0.34, trail);
  }
  f.spark(px, py - size * 0.2, pz, size * 1.7, 0.2 + 0.28 * throb + 0.3 * rush, 0.2);
  if (fall > 0) shed(f, x, z, fall, k);
}

/** Soot and dripping melt stay where they were shed while the stone goes on. */
function shed(f: CalderaFire, x: number, z: number, fall: number, k: number) {
  for (let i = 0; i < 9; i++) {
    const was = (i + 0.5) / 9;
    const a = (fall - was) * FALL;
    if (a <= 0) continue;
    const { x: wx, y: wy, z: wz } = aloft(f, x, z, 1, was);
    f.smoke(wx, wy + a, wz, 3 + a * 4, i + k * 7, 0.05 + a / 0.8);
    f.melt.gob(wx + dice(i, 51) - 0.5, wy, wz + dice(i, 52) - 0.5, 0, -14, 0, 0.2 + 0.3 * dice(i, 53), 1);
  }
}

function crater(f: CalderaFire, x: number, z: number, a: number, k: number, phase: number) {
  if (a <= 0 || a > 2.6) return;
  const p = f.at(x, z);
  const { x: wx, y: wy, z: wz } = p;
  f.spark(wx, wy + 1.4, wz, 5.5 * GROWN, 1.7 * Math.exp(-a * 13), 0.6);
  // a crown of melt jumps off the hole, then a lazy second gulp from the middle
  const crown = { x: wx, z: wz, yaw: k, run: 0 };
  const r = (0.75 + 0.75 * (1 - Math.exp(-a * 9))) * GROWN;
  f.melt.curtain({
    ...crown,
    rx: r,
    rz: r,
    high: 3.3 * GROWN,
    out: 1.5 * GROWN,
    age: a,
    rise: 0.12,
    hang: 0.16,
    fall: 0.42,
    seed: k * 5 + 2,
  });
  f.melt.curtain({
    ...crown,
    rx: 0.36,
    rz: 0.36,
    high: 3 * GROWN,
    out: 0.4,
    age: a - 0.42,
    rise: 0.2,
    hang: 0.08,
    fall: 0.4,
    seed: k + 30,
  });
  gobs(f, x, z, a, 26, 4.6 * GROWN, k + 40);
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
  throwRock(f, x, z, a, 18, 0.8, 4.8 * GROWN, k + 3);
  throwSparks(f, x, z, a, 34, 7.5, k + 5);
}

/** Broken floor pushed up round a hole. */
function lip(f: CalderaFire, x: number, z: number, a: number, k: number, phase: number) {
  const rise = heave(clamp(a / 0.16)) * (1 - ease(clamp((phase - 0.88) / 0.11)));
  for (let i = 0; i < 17; i++) {
    const turn = (i / 17) * Math.PI * 2 + (dice(i + k * 5, 64) - 0.5) * 0.8;
    const r = CRATER_REACH * (0.6 + 0.36 * dice(i + k * 5, 65));
    const big = (0.4 + 1.1 * dice(i + k * 5, 66) ** 2) * GROWN;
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
    omen(f, x, z, phase * length, i);
    if (since < 0) bolide(f, x, z, phase * length, landing(i) * length, i);
    else crater(f, x, z, since * length, i, phase);
  }
}
