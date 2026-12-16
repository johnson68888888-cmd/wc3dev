// Ragged soot and broken plates left by a boss impact fade over CRATER.life.
import { snoise, sstep, voronoiEdge } from '@wc3dev/render';
import { float, length, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import { CRATER, craterSlot } from '../data/crater.ts';
import { createDecalRing, type DecalColor } from '../fx/decal-ring.ts';
import { groundY } from '../world/heights.ts';

const { max: MAX, life: LIFE } = CRATER;

const color: DecalColor = (age, seed) => {
  const fade = smoothstep(0, CRATER.fadeIn, age).mul(smoothstep(LIFE - CRATER.fadeOut, LIFE, age).oneMinus());
  const r = length(uv().sub(0.5).mul(2));
  const grit = snoise(vec3(uv().mul(10), seed));
  const lip = r.add(grit.mul(0.18));
  const inside = sstep(1, 0.67, lip).mul(sstep(1, 0.94, r));
  const rim = smoothstep(1 - CRATER.rim, 1, lip)
    .mul(inside)
    .mul(grit.add(0.53).saturate());
  const p = uv()
    .mul(CRATER.crackScale)
    .add(vec2(seed.mul(17), 0));
  const cracks = sstep(0.07, 0.0, voronoiEdge(p.add(grit.mul(0.13)))).mul(sstep(0.91, 0.25, lip));
  const disc = float(CRATER.inner).mul(inside).add(rim);
  const a = disc.max(cracks).mul(fade).mul(CRATER.alpha);
  const c = float(CRATER.dark).mul(rim.max(0.4)).mul(cracks.oneMinus().mul(0.8).add(0.2));
  return vec4(c, c, c, a);
};

const { stamp, reset } = createDecalRing('crater', color);

let stamped = 0;

/** A crater of `radius` m at (x, z); the oldest one is replaced when the pool is full. */
export function stampCrater(x: number, z: number, radius: number): void {
  const i = craterSlot(stamped, MAX);
  const d = radius * 2;
  stamp(i, x, groundY(x, z) + CRATER.y, z, (i * 2.399) % (Math.PI * 2), d, 1, d);
  stamped++;
}

/** Clears every crater (new game, load, replay seek end). */
export function craterReset(): void {
  stamped = 0;
  reset();
}
