// Render in the same time domain as combat. A trace samples the arc ending at the current tip, never past impact.

import { inView } from '../render/in-view.ts';
import { flightHeight } from '../units/flight.ts';
import { directFlight, P, RAY, shotKind } from '../units/proj-store.ts';
import { streak } from './line-impact.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

const pot = { tint: CHAR.fire, hue: TONE.magma, span: 2.2, size: 0.82, width: 0.19, steps: 12 };
const stone = { ...pot, span: 3.55, size: 1.42, width: 0.34, steps: 16 };
const dart = { tint: CHAR.gold, hue: TONE.wind, span: 1.75, size: 0.21, width: 0.052, steps: 5 };
const budget = 72;
let drawn = 0;
export function beginTraces(): void {
  drawn = 0;
}

export function trace(i: number, t: number, x: number, y: number, z: number, dy: number, fire: boolean): void {
  if (t <= 0 || !inView(x, z, 3)) return;
  if (drawn >= budget) {
    if (shotKind(i) === RAY.sniper) RITE.star.face(x, y, z, 0.14, 0.6, TONE.sun);
    return;
  }
  drawn++;
  const kind = shotKind(i);
  if (kind) {
    streak(kind, x, y, z, P.sx[i], P.sy[i], P.sz[i]);
    return;
  }
  trail(i, t, x, y, z, dy, fire);
}
function trail(i: number, t: number, x: number, y: number, z: number, dy: number, fire: boolean): void {
  const dx = P.tx[i] - P.sx[i];
  const dz = P.tz[i] - P.sz[i];
  const d = Math.max(1, Math.hypot(dx, dz));
  const style = P.ember[i] === 2 ? stone : fire ? pot : dart;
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
    if (style === stone) stoneCinders(k, u, px, py, pz, f);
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

// Sample the same arc as the rock. Progress seeds the curls so paused or frozen shots stay still.
function stoneCinders(k: number, u: number, x: number, y: number, z: number, f: number): void {
  const heat = 1 - u;
  const a = f * 39 + k * 2.4;
  const r = 0.28 + u * 0.36;
  if (k % 4 === 0) RITE.wind.stand(x, y - 0.31, z, 0.38 * heat, 0.87 * heat, 0.78 * heat, TONE.magma);
  RITE.star.face(
    x + r * Math.cos(a),
    y + 0.48 * u + 0.19 * Math.sin(a),
    z + r * Math.sin(a),
    0.27 * heat + 0.05,
    heat,
    k % 2 ? TONE.magma : TONE.sun,
  );
}
