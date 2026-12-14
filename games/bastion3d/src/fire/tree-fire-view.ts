// Flames on burning trees: a flame and a scorch mark per lit tree cell (treeIgnited), removed when the tree is felled
// or beaten out (treeDoused).
import * as THREE from 'three/webgpu';
import { FIRE_VIEW } from '../data/fire.ts';
import { scene } from '../render/render.ts';
import { CELL, cellX, cellZ, gBlock, gFire, NN } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { addFlame, type Flame, removeFlame } from './flames.ts';
import { scorchReset, scorchStamp } from './scorch-view.ts';

const group = new THREE.Group();
scene.add(group);
const burning = new Map<number, Flame>();

/** Tree cell c caught fire: a flame at its foot, once. */
export function treeIgnited(c: number): void {
  if (burning.has(c)) return;
  const x = cellX(c);
  const z = cellZ(c);
  scorchStamp(c);
  burning.set(c, addFlame(group, x, groundY(x, z) + FIRE_VIEW.y, z, FIRE_VIEW.size, false));
}

/** The tree on cell c was felled or put out: its flame goes out. */
export function treeBurnt(c: number): void {
  const f = burning.get(c);
  if (!f) return;
  burning.delete(c);
  removeFlame(f);
}

/** New map or loaded save: flames on the trees the sim has burning. */
export function fireViewReset(): void {
  for (const f of burning.values()) removeFlame(f);
  burning.clear();
  scorchReset();
  for (let c = 0; c < NN; c++) if (gFire[c] > 0 && gBlock[c] === CELL.tree) treeIgnited(c);
}
