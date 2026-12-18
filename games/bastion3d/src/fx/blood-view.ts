// Blood pools on the ground: instanced decal ring; fade in fast, out over a minute and a half.

import { TAU } from '@wc3dev/core';
import { smoothstep, texture, uv, vec4 } from 'three/tsl';
import { IMPACT } from '../data/fx.ts';
import { SPITTER } from '../data/zombies.ts';
import { TX } from '../render/bake.ts';
import { groundY } from '../world/heights.ts';
import { createDecalRing, type DecalColor } from './decal-ring.ts';
import { R } from './particles.ts';

const { decal: DECAL } = IMPACT;

const color: DecalColor = (age) => {
  const fade = smoothstep(0, DECAL.fadeIn, age).mul(smoothstep(...DECAL.fadeOut, age).oneMinus());
  const t = texture(TX.blood.alb, uv());
  return vec4(t.rgb.mul(t.rgb).mul(DECAL.dark), smoothstep(0.3, 0.6, t.a).mul(fade).mul(DECAL.alpha));
};

const { stamp, reset } = createDecalRing('blood', color);
let stamped = 0;

/** A blood pool of size `s` m at (x, z); the oldest one is replaced when the pool is full. */
export function fxDecal(x: number, z: number, s: number): void {
  const [a0, a1] = DECAL.aspect;
  stamp(stamped++ % DECAL.max, x, groundY(x, z) + DECAL.y, z, R() * TAU, s, 1, s * (a0 + R() * (a1 - a0)));
}

/** Clears every pool (new game, load, replay seek end). */
export function bloodReset(): void {
  stamped = 0;
  reset();
  marks = 0;
  acid.reset();
}

const acid = createDecalRing('acid', (age) => {
  const edge = texture(TX.blood.alb, uv()).a;
  return vec4(
    0.135,
    0.054,
    0.006,
    smoothstep(0.22, 0.71, edge)
      .mul(smoothstep(2, 3, age).oneMinus())
      .mul(0.84),
  );
});
let marks = 0;
export function acidMark(x: number, z: number): void {
  acid.stamp(marks++ % SPITTER.stains, x, groundY(x, z) + DECAL.y, z, R() * TAU, 1.55, 1, 1.24);
}
