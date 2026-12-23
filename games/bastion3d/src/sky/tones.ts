// Colours and small measures the forge's effects share.
import type { Tint } from '../fx/fire-stage.ts';
import type { Tempest } from './storm.ts';
import type { Note } from './war.ts';

export const BLUE: Tint = [0.18, 0.62, 2];
export const CINDER: Tint = [1.8, 0.6, 0.12];
export const AMBER: Tint = [2, 1.05, 0.25];
/** The titan's furnace, the arbiter's gold, the drake's violet, the second form's starlight. */
export const MOLTEN: Tint = [2.1, 0.62, 0.1];
export const GOLD: Tint = [2, 1.25, 0.32];
export const VIOLET: Tint = [1.05, 0.22, 2];
export const STARLIGHT: Tint = [1.25, 1.45, 1.9];
/** The star he becomes, and the sun he gathers. */
export const SOLAR: Tint = [2.2, 1.35, 0.55];
export const GREY: Tint = [0.26, 0.25, 0.24];
/** Draws note `n`, `a` seconds old. */
export type Show = (s: Tempest, n: Note, a: number) => void;
export const fade = (a: number, life: number): number => Math.max(0, 1 - a / life);
export type Place3 = [number, number, number];
/** Where a note's path begins and ends. */
export const ends = (n: Note): [Place3, Place3] => {
  const [x, y, z, u, v, w] = n.path;
  return [
    [x, y, z],
    [u, v, w],
  ];
};
/** The point `u` 0..1 of the way from `a` to `b`. */
export const part = (a: Place3, b: Place3, u: number): Place3 => {
  const k = Math.min(1, Math.max(0, u));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
