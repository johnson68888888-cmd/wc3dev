// A calamity fights and is drawn in metres of its own, those it was modelled and choreographed in; a lens says how
// great it is in the world. Everything that touches the world goes through here: men, walls, ground, camera, sound.
// Each calamity, each record of the fight, each blow still to come and each nest carries its lens; whoever steps or
// draws one of them looks through that lens meanwhile, so calamities of any scale share a field.
import { groundY } from '../world/heights.ts';

/** `k` world metres to one of its own, about the world point (x, z), which is the same in both. */
export interface Lens {
  readonly k: number;
  readonly x: number;
  readonly z: number;
}
/** The one looked through now. */
export let LENS: Lens = { k: 1, x: 0, z: 0 };
export function setLens(k: number, x: number, z: number): void {
  LENS = { k, x, z };
}
/** Runs `run` looking through `lens`. */
export function through<T>(lens: Lens, run: () => T): T {
  const before = LENS;
  LENS = lens;
  try {
    return run();
  } finally {
    LENS = before;
  }
}
export const ownX = (x: number): number => LENS.x + (x - LENS.x) / LENS.k;
export const ownZ = (z: number): number => LENS.z + (z - LENS.z) / LENS.k;
export const worldX = (x: number): number => LENS.x + (x - LENS.x) * LENS.k;
export const worldZ = (z: number): number => LENS.z + (z - LENS.z) * LENS.k;
/** The ground under a point of its own, in its own metres. */
export const floorY = (x: number, z: number): number => groundY(worldX(x), worldZ(z)) / LENS.k;
/** What is done to a man, or drawn on him, is not made smaller by as much: he has his size whatever strikes him. */
export const manly = (own: number): number => own / LENS.k ** 0.55;
/** The lenses of a match: one for each scale, about the middle of the map, so that all of one scale share one space. */
const lenses = new Map<number, Lens>();
/** Later blows at the same scale share the restored origin, exactly as before the save. Local pivots
 * (for example a body growing at a nest) are private and must never replace a match lens. */
export function rememberLens(lens: Lens): void {
  if (lens.x === 0 && lens.z === 0) lenses.set(lens.k, lens);
}

export function matchLens(k: number): Lens {
  const lens = lenses.get(k) ?? { k, x: 0, z: 0 };
  lenses.set(k, lens);
  return lens;
}
