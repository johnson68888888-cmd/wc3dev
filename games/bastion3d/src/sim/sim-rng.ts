// Seeded random streams for the simulation, one per subsystem; visual-only randomness uses particles.ts R instead.
import { type Rng, rngStream } from '@wc3dev/core';

const NAMES = [
  'waves',
  'zombies',
  'units',
  'buildings',
  'hero',
  'loot',
  'burn',
  'fire',
  'regrow',
  'runes',
  'ai',
  'map',
] as const;
export type StreamName = (typeof NAMES)[number];

export const SR = Object.fromEntries(NAMES.map((n) => [n, rngStream(0, n)])) as Record<StreamName, Rng>;

export function seedSim(seed: number): void {
  for (const n of NAMES) SR[n].state = rngStream(seed, n).state;
}
export function rngStates(): number[] {
  return NAMES.map((n) => SR[n].state);
}
export function setRngStates(states: readonly number[]): void {
  NAMES.forEach((n, i) => {
    SR[n].state = states[i] ?? 0;
  });
}
