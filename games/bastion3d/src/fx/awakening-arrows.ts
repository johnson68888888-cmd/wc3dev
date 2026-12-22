// The golden flutes and barbs terminate exactly at the interpolated projectile tip.

import type { Object3D } from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import type { HeroKind } from '../data/hero.ts';
import { weaponReady } from '../heroes/awakening.ts';
import { heroUnit } from '../heroes/hero.ts';
import { inView } from '../render/in-view.ts';
import { detail } from '../render/render.ts';
import { flightHeight } from '../units/flight.ts';
import { P } from '../units/proj-store.ts';
import { arch, clip, down, ember, gold } from './awakening-ink.ts';
import { RITE as R } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { ribbonPoint as pen } from './strike-batch.ts';

const { sin, cos, max, min, PI } = Math;

export class SunPath {
  sx = 0;
  sy = 0;
  sz = 0;
  dx = 0;
  dy = 0;
  dz = 0;
  t = 1;
  j = 0;
  arc = 0;
  crit = false;
  direct = true;
}
const trail = new SunPath();
export function sunFlight(i: number, t: number, dx: number, dy: number, dz: number): boolean {
  if (!P.sun[i] || !PREFS.gearGlow) return false;
  if (!inView(P.x[i], P.z[i], 5)) return true;
  trail.sx = P.sx[i];
  trail.sy = P.sy[i];
  trail.sz = P.sz[i];
  trail.dx = dx;
  trail.dy = dy;
  trail.dz = dz;
  trail.j = P.sun[i] - 1;
  trail.t = t;
  trail.arc = P.arc[i];
  trail.crit = P.crit[i] === 1;
  drawArrow(trail, 0);
  if (t < 0.41) R.star.face(trail.sx, trail.sy, trail.sz, 0.67, 0.35 * (1 - t / 0.41), 2);
  return true;
}
export function feather(
  x: number,
  y: number,
  z: number,
  u: number,
  v: number,
  len: number,
  fly: number,
  lift: number,
  w: number,
  fade: number,
): void {
  for (let n = 0; n <= 10; n++) {
    const f = n / 10;
    const h = arch(f);
    const r = w * arch(f ** 0.78) ** 0.85;
    const b = f * fly + 0.24 * fly * h;
    const offset = len * f;
    pen(
      !n,
      x + u * offset - v * b,
      y + lift * f + h * len * 0.12,
      z + v * offset + u * b,
      -v * r * 0.78 - u * r * 0.46,
      r * (lift < 0 ? -0.68 : 0.68),
      u * r * 0.78 - v * r * 0.46,
      down,
      fade,
    );
  }
}

export function drawArrow(path: SunPath, after: number): void {
  const { dx, dy, dz, sx, sy, sz, j, arc, crit, direct } = path;
  const d = Math.hypot(dx, dz) || 0.01;
  const u = dx / d;
  const v = dz / d;
  const t = after === 0 ? path.t : 1;
  const x = sx + dx * t;
  const z = sz + dz * t;
  const y = sy + flightHeight(t, arc, dy, direct);
  const size = (j === 0 ? 1.3 : j === 1 ? 0.76 : 0.95) * (crit ? 1.1 : 1);
  const dim = clip(1 - after / 0.127);
  if (dim === 0 || t < 0.01) return;
  const light = (j === 0 ? 0.96 : j === 1 ? 0.55 : 0.76) * dim;
  const span = min(t, (j === 0 ? 7.4 : 5.6) / d) * dim;

  tail(path, t, u, v, span, size, light);
  const back = t - span;
  R.column.link(
    sx + dx * back,
    sy + flightHeight(back, arc, dy, direct),
    sz + dz * back,
    x,
    y,
    z,
    0.26 * size,
    0.34 * light,
    TONE.wind,
  );
  if (!after) head(path, t, u, v, d, x, y, z, size);
  if (detail.level >= 2) return;
  for (let n = 0; n < 10; n++) {
    const f = (n + 0.19) / 10;
    const h = t - f * span;
    const phi = n * 8.18 + j;
    const cx = sx + h * dx - v * sin(phi) * 0.23 * f;
    const cy = sy + flightHeight(h, arc, dy, direct) + cos(phi) * 0.15 * f;
    const cz = sz + h * dz + u * sin(phi) * 0.23 * f;
    const r = 0.021 * dim * (1 - f * 0.62);
    pen(true, cx, cy, cz, 0, 0, 0, gold, 0);
    pen(false, cx + 0.046 * u, cy, cz + 0.046 * v, -r * v, r, r * u, gold, light);
    pen(false, cx + 0.088 * u, cy, cz + 0.088 * v, 0, 0, 0, gold, 0.2);
  }
}

function tail(path: SunPath, t: number, u: number, v: number, span: number, size: number, light: number): void {
  const { dx, dy, dz, sx, sy, sz, j, arc, direct } = path;
  for (let branch = -1; branch <= 1; branch++) {
    if (branch && (j === 1 || detail.level >= 2)) continue;
    for (let n = 0; n <= 21; n++) {
      const f = n / 21;
      const h = t - span * (1 - f);
      const s = arch(f);
      const bend = branch * (0.045 + 0.1 * s) * sin(f * PI) * size;
      const a = 5 * f + 4 * t;
      const r = (branch ? 0.03 : 0.1) * size * f ** 0.78;
      pen(
        !n,
        sx + h * dx - v * bend * cos(a),
        sy + flightHeight(h, arc, dy, direct) + bend * sin(a),
        sz + h * dz + u * bend * cos(a),
        -v * r,
        0.74 * r,
        u * r,
        branch ? down : gold,
        light * f,
      );
    }
  }
}
function head(
  path: SunPath,
  t: number,
  u: number,
  v: number,
  d: number,
  x: number,
  y: number,
  z: number,
  size: number,
): void {
  const { dx, dy, dz, sy, j, arc, direct } = path;
  const off = min(t, (size * 0.845) / d);
  R.arrowhead.link(
    x - dx * off,
    sy + flightHeight(t - off, arc, dy, direct),
    z - dz * off,
    x,
    y,
    z,
    size,
    0.94,
    16 + j,
  );
  const k = clip(t * 5);
  if (j !== 1)
    for (let side = -1; side <= 1; side += 2)
      for (let n = 0; n < 3; n++) {
        const f = min(t, ((0.3 + 0.124 * n) * size) / d);
        feather(
          x - dx * f,
          sy + flightHeight(t - f, arc, dy, direct),
          z - dz * f,
          -u,
          -v,
          (0.62 - 0.127 * n) * k * size,
          (0.265 - 0.046 * n) * k * side * size,
          (0.15 - 0.044 * n) * k * size,
          0.059 * k * size,
          0.89 * k,
        );
      }
  R.star.face(x - 0.24 * u, y, z - 0.24 * v, 0.27 * size, 0.39, 2);
}

export function chargeWeapon(k: HeroKind, grip: Object3D, attacking: boolean): void {
  if (!attacking || !weaponReady()) return;
  const s = heroUnit();
  if (!s || s.cd < 0 || s.cd > 0.31) return;
  grip.updateWorldMatrix(true, false);
  const bow = grip.matrixWorld.elements;

  if (k === 'watcher') bowCharge(bow, s.cd, s.yaw);
  if (k === 'blademaster') {
    const wind = clip(1 - s.cd / 0.16);
    if (wind <= 0) return;
    for (let j = -1; j <= 1; j += 2)
      for (let n = 0; n <= 20; n++) {
        const f = n / 20;
        const g = 0.04 + 1.34 * f;
        const spread = 0.084 * arch(f) * j * (1.6 - wind);
        const w = 0.044 * arch(f) * wind;
        pen(
          !n,
          bow[12] + bow[4] * g + bow[0] * spread,
          bow[13] + bow[5] * g + bow[1] * spread,
          bow[14] + bow[6] * g + bow[2] * spread,
          bow[0] * w,
          bow[1] * w,
          bow[2] * w,
          ember,
          wind,
        );
      }
  }

  if (k === 'iron') {
    const heat = max(0, 1 - s.cd / 0.31) * min(1, s.cd * 13);
    R.star.face(bow[12] + bow[4] * 0.5, bow[13] + bow[5] * 0.5, bow[14] + bow[6] * 0.5, 0.85, heat * 0.51, 0);
  }
}

function bowCharge(bow: readonly number[], cd: number, yaw: number): void {
  const t = clip(1 - cd / 0.218);
  const cx = bow[12];
  const cy = bow[13];
  const cz = bow[14];
  const strength = t * t * (3 - 2 * t);
  if (t <= 0) return;

  R.star.face(cx, cy, cz, 0.24 + 0.48 * t, strength * 0.68, 2);
  const u = sin(yaw);
  const v = cos(yaw);
  for (let sign = -1; sign <= 1; sign += 2) {
    for (let j = 0; j < 3; j++)
      for (let n = 0; n <= 15; n++) {
        const f = clip(1 - t * 1.19 + j * 0.07 + n * 0.023);
        const ang = sign * (0.21 + j * 0.43);
        const bend = sign * f * (1.85 + 0.23 * j);
        const l = f * (1.59 + 0.31 * j);
        const h = sin(f * PI) * 0.47;
        const w = 0.029 * arch(n / 15);
        pen(
          !n,
          cx - u * l - v * bend,
          cy + f * ang + h,
          cz - v * l + u * bend,
          v * w,
          w,
          -u * w,
          gold,
          strength * 0.85,
        );
      }
    for (let n = 0; n <= 12; n++) {
      const f = n / 12;
      const g = sign * 0.675 * (1 - f);
      const h = 0.19 * (1 - f) ** 2 - 0.135 * sin(4.7 * (1 - f)) * f;
      const w = 0.038 * arch(f) * strength;
      pen(
        !n,
        cx + bow[4] * g + bow[0] * h,
        cy + bow[5] * g + bow[1] * h,
        cz + bow[6] * g + bow[2] * h,
        bow[0] * w,
        bow[1] * w,
        bow[2] * w,
        gold,
        0.9,
      );
    }
  }
}
