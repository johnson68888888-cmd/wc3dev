// A compressed band of cold light follows the terrain. It cracks out from the centre on impact, kicks loose grit
// into the air and fades at the very edge that was warned. The ribbons and dust use the existing bounded pools.
import { TAU } from '@wc3dev/core';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { onFxStep } from './fx.ts';
import { fxDust } from './particles.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { ribbonPoint } from './strike-batch.ts';

const LIGHT = [0.46, 0.24, 1.2] as const;
const LIMIT = 12;
const LIFE = 0.36;
const bursts = Array.from({ length: LIMIT }, () => ({ x: 0, z: 0, r: 0, age: 0 }));
let count = 0;

export function clearTroopStrikes(): void {
  count = 0;
}
export function troopImpact(x: number, _y: number, z: number, r: number): void {
  if (count === LIMIT || !inView(x, z, r) || !inSight(x, z)) return;
  const b = bursts[count++];
  b.x = x;
  b.z = z;
  b.r = r;
  b.age = 0;
  fxDust(x, z, 6, Math.min(5, r * 1.8), Math.min(0.8, r * 0.22), 0.48);
}
function edge(x: number, z: number, r: number, width: number, light: number): void {
  const sections = Math.min(72, Math.ceil(16 + 4 * r));
  for (let j = 0; j <= sections; j++) {
    const t = (j * TAU) / sections;
    const ux = Math.sin(t);
    const uz = Math.cos(t);
    const px = x + ux * r;
    const pz = z + uz * r;
    ribbonPoint(!j, px, groundY(px, pz) + 0.08, pz, ux * width, 0, uz * width, LIGHT, light);
  }
}
function warnings(): void {
  const q = G.troopWar.queue;
  let shown = 0;
  for (let k = 0; k < q.length && shown < LIMIT; k++) {
    const p = q[k];
    if (p.type !== 'burst' || !p.seconds || !inView(p.x, p.z, p.radius) || !inSight(p.x, p.z)) continue;
    const u = 1 - (p.at - G.time) / p.seconds;
    edge(p.x, p.z, p.radius, 0.045 + 0.08 * u, 0.25 + 0.5 * u * u);
    shown++;
  }
}
onFxStep((dt) => {
  if (G.troopWar.queue.length) warnings();
  for (let j = count - 1; j >= 0; j--) {
    const b = bursts[j];
    const t = b.age / LIFE;
    if (t >= 1) {
      bursts[j] = bursts[--count];
      bursts[count] = b;
      continue;
    }
    const r = b.r * (1 - (1 - t) ** 4);
    edge(b.x, b.z, r, 0.24 * (1 - t), 1 - t * t);
    RITE.ash.stand(b.x, groundY(b.x, b.z) + 0.06, b.z, b.r, 1, 0.8 * (1 - t), TONE.rift);
    b.age += dt;
  }
});
