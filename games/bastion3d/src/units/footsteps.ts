// Footstep rules (pure): when a walker is due a step and what ground it is on. footstep-view.ts plays them.
import type { Surface } from '@wc3dev/sfx';
import { FOOTSTEP } from '../data/footstep.ts';
import type { MapSpec } from '../data/map.ts';

/** Steps due after walking `d` m on top of `acc` m carried over (distance since the last step). */
export function strideCount(acc: number, d: number, stride: number): number {
  return Math.floor((acc + d) / stride);
}

/** Carry-over after `strideCount`: the distance since the last step; a teleport (`d` ≥ FOOTSTEP.jump) restarts it. */
export function strideRest(acc: number, d: number, stride: number): number {
  return d >= FOOTSTEP.jump ? 0 : (acc + d) % stride;
}

/** A snowfield or settled snow covers puddles. Fresh flakes alone do not cover the road. */
export function surfaceFor(
  biome: MapSpec['biome'],
  weather: MapSpec['weather'],
  cobble: number,
  wet = 0,
  covered = false,
): Surface {
  if (biome === 'snow' || covered) return 'snow';
  if (weather === 'rain' || wet >= FOOTSTEP.soaked) return 'wet';
  return cobble >= FOOTSTEP.cobble ? 'stone' : 'dirt';
}

/**
 * Per-walker state indexed by soldier slot; `id` guards a reused slot (a new game's reused id is caught by the jump).
 */
let acc = new Float64Array(256);
let lastX = new Float64Array(256);
let lastZ = new Float64Array(256);
let owner = new Float64Array(256);

/** Moves walker (`slot`, `id`) to (x, z) and returns whether a step is due (distance walked since last call). */
export function walkerStep(slot: number, id: number, x: number, z: number): boolean {
  if (slot >= owner.length) grow(slot + 1);
  if (owner[slot] !== id) {
    owner[slot] = id;
    acc[slot] = 0;
    lastX[slot] = x;
    lastZ[slot] = z;
    return false;
  }
  const dx = x - lastX[slot];
  const dz = z - lastZ[slot];
  if (dx === 0 && dz === 0) return false;
  const d = Math.sqrt(dx * dx + dz * dz);
  lastX[slot] = x;
  lastZ[slot] = z;
  const n = strideCount(acc[slot], d, FOOTSTEP.stride);
  acc[slot] = strideRest(acc[slot], d, FOOTSTEP.stride);
  return n > 0 && d < FOOTSTEP.jump;
}

function grow(n: number): void {
  let m = owner.length;
  while (m < n) m *= 2;
  const copy = <T extends Float64Array | Float64Array>(a: T, make: (m: number) => T): T => {
    const b = make(m);
    b.set(a);
    return b;
  };
  acc = copy(acc, (k) => new Float64Array(k));
  lastX = copy(lastX, (k) => new Float64Array(k));
  lastZ = copy(lastZ, (k) => new Float64Array(k));
  owner = copy(owner, (k) => new Float64Array(k));
}

/** What a step leaves on `surface`: a footprint in snow and mud, a dust puff on dry dirt, nothing on stone. */
export function stepMark(surface: Surface): 'print' | 'dust' | null {
  if (surface === 'snow' || surface === 'wet') return 'print';
  return surface === 'dirt' ? 'dust' : null;
}
