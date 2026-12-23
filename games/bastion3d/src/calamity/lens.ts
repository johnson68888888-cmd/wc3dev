// A calamity fights and is drawn in metres of its own, those it was modelled and choreographed in; the lens says how
// great it is in the world. Everything that touches the world goes through here: men, walls, ground, camera, sound.
// One lens for all: calamities on the field together must share a scale.
import { groundY } from '../world/heights.ts';

/** World metres to one of its own, about the world point (x, z), which is the same in both. */
export const LENS = { k: 1, x: 0, z: 0 };
export function setLens(k: number, x: number, z: number): void {
  Object.assign(LENS, { k, x, z });
}
export const ownX = (x: number): number => LENS.x + (x - LENS.x) / LENS.k;
export const ownZ = (z: number): number => LENS.z + (z - LENS.z) / LENS.k;
export const worldX = (x: number): number => LENS.x + (x - LENS.x) * LENS.k;
export const worldZ = (z: number): number => LENS.z + (z - LENS.z) * LENS.k;
/** The ground under a point of its own, in its own metres. */
export const floorY = (x: number, z: number): number => groundY(worldX(x), worldZ(z)) / LENS.k;
/** What is done to a man, or drawn on him, is not made smaller by as much: he has his size whatever strikes him. */
export const manly = (own: number): number => own / LENS.k ** 0.55;
