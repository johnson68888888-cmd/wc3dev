// A shot that landed in the same tick still gets a short, fading trace between its release and impact.

import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { releaseAt } from '../units/release.ts';
import { SOL } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { CHAR } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

const rows = Array.from({ length: 48 }, () => ({ x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, time: -1, blue: false }));
let next = 0;
export function clearShortShots(): void {
  for (const row of rows) row.time = -1;
  next = 0;
}
export function queueShortShot(x: number, y: number, z: number, id: number, slot: number): void {
  const s = SOL[slot];
  if (!s || s.id !== id || s.def.melee || !inView(x, z, 3)) return;
  const p = releaseAt(s.def.key, s.x, groundY(s.x, s.z), s.z, s.yaw, s.def.sc);
  const a = rows[next];
  next = (next + 1) % rows.length;
  a.time = G.time;
  a.x = p.x;
  a.y = groundY(p.x, p.z) + p.y;
  a.z = p.z;
  a.tx = x;
  a.ty = y;
  a.tz = z;
  a.blue = s.def.key === 'sniper';
}
export function drawShortShots(): void {
  for (const a of rows) {
    const fade = 1 - (G.time - a.time) / 0.095;
    if (fade <= 0) continue;
    const color = a.blue ? CHAR.frost : CHAR.gold;
    const w = (a.blue ? 0.054 : 0.033) * fade;
    const dx = a.tx - a.x;
    const dz = a.tz - a.z;
    const k = w / Math.max(0.01, Math.hypot(dx, dz));
    ribbonPoint(true, a.x, a.y, a.z, dz * k, w, -dx * k, color, 0.82 * fade);
    ribbonPoint(false, a.tx, a.ty, a.tz, dz * k, w, -dx * k, color, 0.62 * fade);
  }
}
