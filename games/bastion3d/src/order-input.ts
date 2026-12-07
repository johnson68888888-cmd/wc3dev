// Orders from a screen point: right click (a zombie: attack it, the ground: move) and the aimed card / hotkey orders.
import { V3 } from '@wc3dev/procgeo';
import type { PointOrder } from '@wc3dev/rts/sim';
import { groundAt } from './camera.ts';
import { attackSelected, orderSelected, takeAim } from './hud/actions.ts';
import type { ZombieId } from './ids.ts';
import { zombieAt } from './picking.ts';
import { Z } from './zombies.ts';

const _g = new V3();

/** `kind` at the ground under (sx, sy); false when nothing selected takes orders or the point misses the ground. */
function groundOrder(kind: PointOrder, sx: number, sy: number): boolean {
  return groundAt(sx, sy, _g) !== null && orderSelected(kind, _g.x, _g.z);
}

/** Attacks the zombie drawn under (sx, sy); false when there is none or no soldier is selected. */
function zombieOrder(sx: number, sy: number): boolean {
  const i = zombieAt(sx, sy);
  return i >= 0 && attackSelected(Z.id[i] as ZombieId);
}

/** Right click / long press (WC3 smart order): a zombie under the pointer is attacked, else move there. */
export function smartOrder(sx: number, sy: number): boolean {
  return zombieOrder(sx, sy) || groundOrder('move', sx, sy);
}

/** Gives the order waiting in `aim` at (sx, sy): an attack aimed at a zombie attacks only it. False when none waits. */
export function aimedOrder(sx: number, sy: number): boolean {
  const kind = takeAim();
  if (!kind) return false;
  if (!(kind === 'attack' && zombieOrder(sx, sy))) groundOrder(kind, sx, sy);
  return true;
}
