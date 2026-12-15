// Bodies left by a collapsed horde building, drawn in the walker crowd. Scenery only: they block no cell.
import { TAU } from '@wc3dev/core';
import type { Crowd } from '@wc3dev/figure';
import { HORDE_ART } from '../data/horde-art.ts';
import { CORPSE_SINK } from '../data/view.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { onFxStep } from '../fx/fx.ts';
import { DISC, R, randDisc, randIn } from '../fx/particles.ts';
import { inView } from '../render/in-view.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { groundY } from '../world/heights.ts';

const D = HORDE_ART.corpse;
const LIFE = ZOMBIE.corpseT;
/** Ring buffer; `left`: seconds until the body is gone, 0 for a free slot. */
const px = new Float32Array(D.max);
const py = new Float32Array(D.max);
const pz = new Float32Array(D.max);
const size = new Float32Array(D.max);
const yaw = new Float32Array(D.max);
const left = new Float32Array(D.max);
let next = 0;
let count = 0;

/** Scatters bodies over a building `w` m wide; they last as long as ordinary dead walkers. */
export function dropRemains(x: number, z: number, w: number): void {
  const n = Math.max(D.min, Math.round(D.perM * w));
  for (let j = 0; j < n; j++) {
    const i = next;
    next = (next + 1) % D.max;
    if (left[i] <= 0) count++;
    randDisc(x, z, w * D.spread);
    px[i] = DISC.x;
    pz[i] = DISC.z;
    size[i] = randIn(D.scale);
    py[i] = groundY(px[i], pz[i]) + size[i] * D.lift;
    yaw[i] = R() * TAU;
    left[i] = LIFE;
  }
}

/** Drops every body (new map / loaded game). */
export function remainsReset(): void {
  left.fill(0);
  next = 0;
  count = 0;
}

onFxStep((dt) => {
  if (!count) return;
  for (let i = 0; i < D.max; i++) {
    if (left[i] <= 0) continue;
    left[i] -= dt;
    if (left[i] <= 0) count--;
  }
});

/** Append after live zombies, so a full crowd drops only scenery. Hold the fallen pose until the body sinks. */
export function drawRemains(c: Crowd): void {
  if (!count) return;
  const m = c.next;
  for (let i = 0; i < D.max; i++) {
    if (left[i] <= 0 || !inView(px[i], pz[i], size[i])) continue;
    const k = left[i] / LIFE;
    m.x = px[i];
    m.y = py[i] - (1 - k) * D.sink;
    m.z = pz[i];
    m.yaw = yaw[i];
    m.s = size[i] * Math.min(1, k / D.fade);
    m.mode = ANIM.die;
    m.mt = CORPSE_SINK.after;
    m.vr = yaw[i] / TAU;
    m.r = D.tint[0];
    m.g = D.tint[1];
    m.b = D.tint[2];
    m.ph = m.b0 = m.b1 = m.b2 = m.b3 = 0;
    c.add();
  }
}
