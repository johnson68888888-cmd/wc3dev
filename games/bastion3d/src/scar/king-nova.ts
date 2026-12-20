// Death Nova: an eye of doom drinks the life out of the ground, falls, and everything to its edge cracks and goes grey.
import { TAU } from '@wc3dev/core';
import { AIR, SCAR_LIFE, SOILS } from '../data/scars.ts';
import { BOSS_PHASE as BP } from '../data/zombies.ts';
import { dice } from '../fx/cards.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { CHAR, fork } from '../fx/ritual-motion.ts';
import { groundY } from '../world/heights.ts';
import { clamp, dustRing, ease, fling, fumes, glare, heave, litBy, rare, slab } from './gestures.ts';
import { wring } from './souls.ts';
import { AIRBORNE, SOIL, stones } from './stage.ts';

const R = BP.novaR;
/** Seconds the break takes to reach the edge. */
const RUN = 0.42;

/** `t` 0..1 to the burst: cracks spread, loose stone lifts and strands of life wind up into the eye. */
export function gatherNova(x: number, z: number, t: number): void {
  const y = groundY(x, z);
  const h = y + 4.9 + 1.6 * t;
  SOIL.barren.warn(x, z, R, t);
  // the field takes a few frames to show a mark, so the wound is laid before the warning goes
  if (t > 0.9) SOIL.barren.mark(x, z, 0, R * 0.99, 0.62, 0, 0.6);
  RITE.globe.face(x, h, z, 3.35 * Math.sqrt(t), Math.min(1, t * 3), TONE.rift);
  stones.tint(SOILS.barren.glow);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + t * 0.5;
    const d = R * (0.2 + 0.72 * Math.sqrt(dice(i, 51)));
    const lift = ease(clamp(t * 1.5 - 0.6 * dice(i, 52)));
    if (lift <= 0) continue;
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const s = (0.16 + 0.6 * rare(i, 53)) * Math.min(1, lift * 4);
    const py = groundY(px, pz) + lift * (0.6 + 2.6 * dice(i, 54));
    stones.push(px, py, pz, s, s * 1.2, s, a, t * 3 + i, t * 2, 0.5 * lift);
    if (i % 6 === 0) fork(x, h, z, px, py, pz, Math.floor(t * 14) + i, 0.05, CHAR.arc, t * t * 0.8);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + 0.7;
    const d = R * (0.25 + 0.7 * Math.sqrt(dice(i, 55)));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    wring(px, groundY(px, pz), pz, x, h, z, t * 1.5 - 0.5 * dice(i, 56), 1, 1.1, i);
  }
}

/** The floor breaks outwards in clumps, never as one even wall. */
function upheaval(x: number, z: number, a: number, k: number): void {
  const sunk = ease(clamp((a - 2.1) / 1.1));
  stones.tint(litBy(SOILS.barren.glow, SOILS.barren.flare, 0.2 * Math.exp(-a * 3)));
  for (let i = 0; i < 170; i++) {
    const id = i + k * 173;
    const turn = i * 2.39996 + dice(id, 61) * 0.6;
    const far = R * Math.min(0.97, 0.1 + 0.9 * Math.sqrt((i + dice(id, 62)) / 170));
    const own = a - (far / R) * RUN - 0.06 * dice(id, 63);
    if (own <= 0) continue;
    const surge = 0.5 + 0.5 * Math.sin(turn * 3 + far * 0.6) * Math.sin(turn * 2 + k);
    const size = rare(id, 64) * (0.25 + surge);
    const up = heave(clamp(own / 0.18)) * (1 - sunk);
    const px = x + Math.sin(turn) * far;
    const pz = z + Math.cos(turn) * far;
    const heat = 1.1 * Math.exp(-own * 1.6);
    slab(px, pz, turn, 0.26 + 1.35 * size, 0.34 + 2.3 * size, up, 0.35 + 0.6 * dice(id, 65), heat, id);
    if (i % 12 === 5) fling(px, pz, own, 7, 0.62, 3.8, 10, id);
    if (i % 9 === 4) glare(px, pz, own, 1, 0.3, 2.4 + 3.4 * surge, SOILS.barren.flare, id);
  }
}

function strikes(x: number, h: number, z: number, t: number, fade: number): void {
  const { halo } = AIRBORNE;
  halo.tint(0.5 * fade, 0.22 * fade, 1.3 * fade);
  for (let i = 0; i < 6; i++) {
    const k = Math.floor(t * 16 + i * 0.54);
    const a = (i * TAU) / 6 + 0.7 * dice(k, 71) + i;
    const d = R * (0.35 + 0.58 * dice(k + i * 13, 72));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const g = groundY(px, pz);
    const glow = (0.69 + 0.31 * Math.sin(k * 53 + i)) * fade;
    fork(x, h, z, px, g, pz, k + i, 0.12, CHAR.arc, glow);
    fork(x, h, z, px + d * 0.16, g, pz + 0.37, k - i + 3, 0.05, CHAR.arc, glow * 0.69);
    halo.face(px, g + 0.35, pz, 2.2, 1.5, 0, 0);
  }
}

/** The dead ground lets go of everything at once: torn strands of soul shoot up behind the running break. */
function release(x: number, z: number, a: number, k: number): void {
  for (let i = 0; i < 26; i++) {
    const id = i + k * 29;
    const turn = i * 2.4 + dice(id, 75) + k;
    const u = Math.sqrt(dice(id, 76));
    const px = x + Math.cos(turn) * R * 0.95 * u;
    const pz = z + Math.sin(turn) * R * 0.95 * u;
    const g = groundY(px, pz);
    const high = 3.6 + 6 * rare(id, 77);
    const out = 0.06 * u * R;
    const own = (a - u * RUN) * (1.5 + 0.7 * dice(id, 78));
    wring(px, g, pz, px + Math.cos(turn) * out, g + high, pz + Math.sin(turn) * out, own, 1.8, 1.15, id);
  }
}

export function nova(x: number, z: number, a: number, k: number): void {
  const y = groundY(x, z);
  const t = a / 1.64;
  const h = y + 6.5 - Math.min(1, t * 1.35) ** 4 * 5.4;
  const fade = Math.max(0, 1 - (1.32 * t) ** 3);
  if (fade > 0) {
    RITE.globe.face(x, h, z, 3.35 * fade, fade, TONE.rift);
    strikes(x, h, z, t, fade);
  }
  const front = R * Math.min(1, a / RUN);
  // the warning's cracks stay open under the running break
  if (a < 0.1) SOIL.barren.mark(x, z, 0, R * 0.99, 0.62, 0, 0.6);
  if (a < RUN + 0.12) SOIL.barren.mark(x, z, Math.max(0, front - 1.7), front * 0.99, 1, 0);
  SOIL.barren.flare(Math.min(1, 1.3 * Math.exp(-Math.max(0, a - RUN * 0.6) * 3.6)));
  upheaval(x, z, a, k);
  const lit = litBy(AIR.ash, SOILS.barren.flare, 0.09 * Math.exp(-a * 4));
  dustRing(x, z, a, 34, R * 0.4, 4.4, 4.4, lit, k);
  dustRing(x, z, a - RUN * 0.8, 70, R * 0.9, 3.4, 3.6, lit, k + 9);
  release(x, z, a, k);
  fumes(x, z, a - 0.3, 15, R * 0.85, 2.8, SCAR_LIFE.nova - 0.5, AIR.shade, k);
  // what was torn loose drifts up and thins out
  for (let i = 0; i < 14; i++) {
    const turn = i * 2.4 + k;
    const d = R * (0.2 + 0.7 * Math.sqrt(dice(i + k, 73)));
    const px = x + Math.cos(turn) * d;
    const pz = z + Math.sin(turn) * d;
    const g = groundY(px, pz);
    wring(px, g, pz, px + 0.6, g + 3.6, pz - 0.5, a * 0.6 - 0.3 - 0.4 * dice(i, 74), 0.7, 1.1, i + k);
  }
}
