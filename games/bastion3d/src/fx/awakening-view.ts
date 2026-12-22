// Consume only confirmed hits. Transient records have a hard cap regardless of horde size.
import { PREFS } from '../app/prefs.ts';
import { AWAKENING, SUN_ARROW } from '../data/awakening.ts';
import { HERO_KINDS } from '../data/hero.ts';
import { awakeDark } from '../heroes/awaken-state.ts';
import { startRite } from '../heroes/rite-calls.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { drawArrow, feather, SunPath } from './awakening-arrows.ts';
import { arch, clip, ember, gold, hues, voidInk } from './awakening-ink.ts';
import { RITE as R } from './ritual-batch.ts';
import { type Ink, ribbonPoint as pen } from './strike-batch.ts';

const { sin, cos } = Math;
const CRIT_SHAKE = 0.1;
/** The rite each kind of melee wave shows as. */
const WAVES = { iron: 'rift', blademaster: 'moonCut', lichking: 'abyss' } as const;
class Burst {
  x = 0;
  y = 0;
  z = 0;
  born = -1;
  i = 0;
  number = 0;
  crit = false;
  yaw = 0;
  readonly path = new SunPath();
}
const bursts = Array.from({ length: 24 }, () => new Burst());
let next = 0;
const origin = new SunPath();
export function clearAwakening(): void {
  for (const b of bursts) b.born = -1;
  next = 0;
}
function burst(x: number, y: number, z: number, yaw: number, i: number, role: number, crit: boolean): Burst {
  const b = bursts[next];
  next = (next + 1) % bursts.length;
  b.x = x;
  b.y = y;
  b.z = z;
  b.i = i;
  b.yaw = yaw;
  b.born = G.time;
  b.number = role;
  b.crit = crit;
  return b;
}
export function forgeWaveStart(x: number, yaw: number, z: number, r: number, code: number): void {
  if (!PREFS.gearGlow) return;
  const i = Math.abs(code);
  const kind = HERO_KINDS[i];
  if (kind === 'watcher') return;
  const crit = code < 0;
  startRite(WAVES[kind], x, z, AWAKENING[kind].r, yaw, r, crit ? 1.22 : 1);
  if (crit && inView(x, z, 3)) camShake(CRIT_SHAKE);
  const tip = kind === 'blademaster' ? r : 0;
  const tx = x + tip * sin(yaw);
  const tz = z + tip * cos(yaw);
  burst(tx, groundY(tx, tz) + 1.12, tz, yaw, i, 0, crit);
}
export function forgeContact(x: number, _y: number, z: number, yaw: number, i: number): void {
  if (PREFS.gearGlow) burst(x, groundY(x, z) + 1.12, z, yaw, i, 1, false);
}
export function sunStart(x: number, y: number, z: number, arc: number): void {
  origin.sx = x;
  origin.sy = y;
  origin.sz = z;
  origin.arc = arc;
}
export function sunFinish(x: number, y: number, z: number, crit: number, role: number): void {
  if (!PREFS.gearGlow) return;
  const b = burst(x, y, z, Math.atan2(x - origin.sx, z - origin.sz), 0, role - 1, !!crit);
  const p = b.path;
  p.sx = origin.sx;
  p.sy = origin.sy;
  p.sz = origin.sz;
  p.arc = origin.arc;
  p.dx = x - p.sx;
  p.dy = y - p.sy;
  p.dz = z - p.sz;
  p.crit = b.crit;
  p.j = b.number;
  const main = role === SUN_ARROW.main;
  startRite('sunbolt', x, z, 1, b.yaw, y - groundY(x, z), (crit ? 1.25 : 1) * (main ? 1 : 0.74));
  if (crit && main && inView(x, z, 3)) camShake(CRIT_SHAKE);
}
export function drawAwakening(sub: number): void {
  if (!PREFS.gearGlow) return;
  awakeDark();
  const time = G.time + sub;
  for (let j = 0; j < bursts.length; j++) {
    const b = bursts[j];
    const age = time - b.born;
    if (age >= 0 && age < 0.258 && inView(b.x, b.z, 3)) hit(b, age);
  }
}
function glint(x: number, y: number, z: number, w: number, c: Ink, p: number): void {
  for (let k = 0; k < 2; k++) {
    const dx = k ? w : 0;
    const dy = k ? 0 : w;
    pen(true, x - dx, y - dy, z, 0, 0, 0, c, 0);
    pen(false, x, y, z, dy * 0.18, dx * 0.18, w * 0.06, c, p);
    pen(false, x + dx, y + dy, z, 0, 0, 0, c, 0);
  }
}

function hit(b: Burst, age: number): void {
  const { x, y, z, i } = b;
  const p = age / 0.258;
  const c = hues[i];
  if (i === 0 || i === 2) {
    if (i === 0) goldStrike(b, p, age);
    else bloodStrike(b, p);
    return;
  }
  glint(x, y, z, 0.59 * (1 - p) ** 2, c, 0.9);
  for (let n = 0; n < 11; n++) {
    const a = 2.4 * n;
    const b = cos(n * 5.05);
    const h = sin(a);
    const r = (0.38 + 0.32 * p) * (0.8 + 0.26 * b);
    const x1 = x + h * r;
    const z1 = z + cos(a) * r;
    const y1 = y + b * r + 0.2 * p;
    const size = 0.043 * (1 - p);
    pen(true, x + h * r * p, y + b * r * p, z + cos(a) * r * p, 0, 0, 0, c, 0.2);
    pen(false, x1, y1, z1, size * b, -size * h, size * 0.46, c, 1 - p);
    pen(false, x1 + h * 0.12, y1 + b * 0.12, z1 + cos(a) * 0.12, 0, 0, 0, c, 0);
  }
}

function goldStrike(b: Burst, p: number, age: number): void {
  const { x, y, z } = b;
  const u = sin(b.yaw);
  const v = cos(b.yaw);
  const h = forceOf(b);
  const main = b.number === 0;
  const fade = (1 - p) ** 1.32;
  const size = h * (main ? 1 : 0.71);
  drawArrow(b.path, age + 0.00001);
  R.star.face(x, y, z, 1.09 * size, fade * 0.89, 2);
  for (let n = 0; n < (main ? 9 : 6); n++) {
    const a = 2.4 * n + 0.47 * b.number;
    const k = cos(a);
    const q = sin(a);
    const l = (0.18 + 0.81 * p) * size * (1 + 0.24 * cos(17 * n));
    const dx = u * 0.66 - v * 0.85 * k;
    const dz = v * 0.66 + u * 0.85 * k;
    const tx = x + dx * l;
    const ty = y + q * l - p * p * 0.37;
    const tz = z + dz * l;
    if (n % 2 === 0)
      feather(tx, ty, tz, u, v, -0.39 * size, cos(a + 1.5) * 0.26 * size, 0.24 * q * size, 0.076 * size, fade);
    const r = 0.031 * size * (1 - p);
    pen(true, x + dx * l * 0.38, y + q * l * 0.38, z + dz * l * 0.38, 0, 0, 0, gold, 0);
    pen(false, tx, ty, tz, -v * r, r * 0.8, u * r, gold, fade);
    pen(false, tx + dx * 0.16, ty + q * 0.16, tz + dz * 0.16, 0, 0, 0, gold, 0.2);
  }
}
const forceOf = (b: Burst): number => (b.crit ? 1.27 : 1);
function bloodStrike(b: Burst, p: number): void {
  const { x, y, z } = b;
  const u = sin(b.yaw);
  const v = cos(b.yaw);
  const h = forceOf(b);
  const main = b.number === 0;
  const fade = (1 - p) ** 1.32;
  const size = h * (main ? 1 : 0.71);
  const lean = main ? 0.43 : -0.42;
  const length = size * (0.74 + 0.42 * clip(p * 5));
  for (let a = 0; a < 2; a++)
    for (let n = 0; n <= 20; n++) {
      const f = n / 20;
      const k = (2 * f - 1) * length;
      const r = arch(f) * (a ? 0.033 : 0.125) * size * (1 - p);
      pen(
        !n,
        x + k * u - 0.16 * v,
        y + lean * k + (a ? 0.047 : 0),
        z + k * v + 0.16 * u,
        -lean * u * r,
        r,
        -lean * v * r,
        a ? ember : voidInk,
        fade,
      );
    }

  if (b.crit) R.star.face(x, y, z, 1.1 * size, 0.56 * fade, 6);
  bloodFragments(x, y, z, p, size, fade);
}
function bloodFragments(x: number, y: number, z: number, p: number, size: number, fade: number): void {
  for (let n = 0; n < 12; n++) {
    const a = n * 2.4;
    const u1 = sin(a);
    const v1 = cos(a);
    const l = (0.28 + p) * (0.8 + 0.22 * sin(13 * n)) * size;
    const dx = x + u1 * l;
    const dz = z + v1 * l;
    const dy = y + l * sin(n * 6.87) - p * p * 0.44;
    const r = 0.042 * size * (1 - p);
    pen(true, x + u1 * l * 0.54, y + (dy - y) * 0.51, z + v1 * l * 0.54, 0, 0, 0, ember, 0);
    pen(false, dx, dy, dz, r * v1, r * 0.65, -r * u1, n % 3 ? ember : voidInk, fade);
    pen(false, dx + u1 * 0.1, dy + 0.05, dz + v1 * 0.1, 0, 0, 0, ember, 0);
  }
}
