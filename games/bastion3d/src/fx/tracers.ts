// Render in the same time domain as combat. A trace samples the arc ending at the current tip, never past impact.
import { SOLDIER } from '../data/units.ts';
import { inView } from '../render/in-view.ts';
import { flightHeight } from '../units/flight.ts';
import { directFlight, P, PERCH_SOURCE } from '../units/proj-store.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

interface Tip {
  x: number;
  y: number;
  z: number;
  t: number;
  ox: number;
  oy: number;
  oz: number;
}

/** Two strands wind around the projectile, with a tight knot at the leading end. */
export function venomBolt(tip: Tip, yaw: number, scale: number): void {
  const { x: px, y: py, z: pz, t } = tip;
  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  const { ox, oz, oy: head } = tip;
  RITE.star.face(px, py, pz, 0.52 * scale, 0.88, TONE.venom);
  for (let j = -1; j <= 1; j += 2) {
    for (let k = 0; k <= 14; k++) {
      const u = k / 14;
      const f = 1 - u * Math.min(1, 0.48 / t);
      const a = 9 * u + t * 11;
      const r = 0.17 * j * Math.sin(u * Math.PI) * scale;
      const tx = ox + (px - ox) * f + co * Math.cos(a) * r;
      const ty = head + (py - head) * f + 1.24 * t * t * f * (1 - f) + Math.sin(a) * r;
      const tz = oz + (pz - oz) * f - si * Math.cos(a) * r;
      const w = 0.085 * scale * (1 - u);
      ribbonPoint(k === 0, tx, ty, tz, w * co, w, -w * si, CHAR.silk, 1 - u);
      if (k === 5 || k === 10) RITE.star.face(tx, ty, tz, 0.18, 1 - u, TONE.venom);
    }
  }
}

const pot = { tint: CHAR.fire, hue: TONE.magma, span: 2.2, size: 0.82, width: 0.19, steps: 12 };
const tracer = { tint: CHAR.frost, hue: TONE.steel, span: 3.45, size: 0.37, width: 0.078, steps: 5 };
const dart = { tint: CHAR.gold, hue: TONE.wind, span: 1.75, size: 0.21, width: 0.052, steps: 5 };
const budget = 72;
let drawn = 0;
export function beginTraces(): void {
  drawn = 0;
}

export function sniperTrace(i: number): boolean {
  return P.own[i] === PERCH_SOURCE.sniper || (P.own[i] >= 0 && P.spd[i] === SOLDIER.sniperShot.spd);
}
export function trace(i: number, t: number, x: number, y: number, z: number, dy: number, fire: boolean): void {
  if (t <= 0 || !inView(x, z, 3)) return;
  if (drawn >= budget) {
    if (sniperTrace(i)) RITE.star.face(x, y, z, tracer.size, 0.6, tracer.hue);
    return;
  }
  drawn++;
  const dx = P.tx[i] - P.sx[i];
  const dz = P.tz[i] - P.sz[i];
  const d = Math.max(1, Math.hypot(dx, dz));
  const style = fire ? pot : sniperTrace(i) ? tracer : dart;
  const { tint, hue, steps: n, size } = style;
  const direct = directFlight(i);
  const span = Math.min(t, style.span / d);
  RITE.star.face(x, y, z, size, fire ? 0.96 : 0.6, hue);
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const f = t - u * span;
    const px = P.sx[i] + f * dx;
    const pz = P.sz[i] + f * dz;
    const py = P.sy[i] + flightHeight(f, P.arc[i], dy, direct);
    const w = style.width * (1 - u);
    ribbonPoint(k === 0, px, py, pz, (w * dz) / d, w, (-w * dx) / d, tint, (1 - u) * 0.94);
    if (fire && k % 3 === 1)
      RITE.star.face(
        px + 0.12 * Math.sin(36 * f),
        py + 0.26 * u,
        pz + 0.15 * Math.cos(32 * f),
        0.46 * (1 - u),
        0.68,
        TONE.magma,
      );
  }
}
