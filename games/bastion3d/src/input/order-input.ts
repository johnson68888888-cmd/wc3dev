// Orders from a screen point: right click (a zombie: attack it, an item on the ground: the hero takes it, the ground:
// move) and the aimed orders and skills.
import { V3 } from '@wc3dev/procgeo';
import type { PointOrder } from '@wc3dev/rts/sim';
import type { Building } from '../buildings/buildings.ts';
import { fxMarker } from '../fx/order-marker.ts';
import { orderSelected, rallyOnUnit, report, resumeIfPaused, takeAim } from '../hud/actions.ts';
import { garrisonOn } from '../hud/garrison-actions.ts';
import { aimedAt, pickupOrder } from '../hud/hero-actions.ts';
import { groundAt, input } from '../render/camera.ts';
import { command } from '../sim/commands.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import type { ZombieId } from '../sim/ids.ts';
import { ackSelected } from '../units/unit-ack.ts';
import { Z } from '../zombies/zombies.ts';
import { soldierAt, zombieAt } from './body-pick.ts';
import { buildingAt } from './building-pick.ts';
import { dropAt } from './picking.ts';
import { smartTarget } from './picking-logic.ts';
import { sel } from './selection.ts';

/** Focus a zombie or hostile structure, optionally after the selected units' queued orders. */
function attackSelected(target: number | Building, queued = false): boolean {
  if (!sel.units.size || (typeof target !== 'number' && !isEnemy(HUMAN, target.f))) return false;
  const args = { ids: [...sel.units].map((s) => s.id), ...(queued && { queued: true as const }) };
  const reason = command(
    typeof target === 'number'
      ? { t: 'attack', zid: Z.id[target] as ZombieId, ...args }
      : { t: 'attackBuilding', id: target.id, ...args },
  );
  report(reason);
  if (reason) return true;
  ackSelected('order', 'target');
  if (typeof target !== 'number') fxMarker(target.x, target.z, true);
  else fxMarker(Z.x[target], Z.z[target], true);
  return true;
}

const _g = new V3();

/** Shift held: the order is queued after the ones each soldier has. */
const queued = (): boolean => input.held('queueMod');

/** `kind` at the ground under (sx, sy); false when nothing selected takes orders or the point misses the ground. */
function groundOrder(kind: PointOrder, sx: number, sy: number): boolean {
  return groundAt(sx, sy, _g) !== null && orderSelected(kind, _g.x, _g.z, queued());
}

/** An aimed attack on a specific enemy takes priority over attack-move. */
function attackOrder(sx: number, sy: number): boolean {
  const i = zombieAt(sx, sy);
  if (i >= 0) return attackSelected(i, queued());
  const b = buildingAt(sx, sy);
  return !!b && attackSelected(b, queued());
}

/** Right click / long press (WC3 smart order): a zombie under the pointer is attacked, an item on the ground is
 *  taken by the selected hero, a building with garrison slots takes the selected soldiers in, a friendly soldier is
 *  the rally target of selected barracks, else move there. */
export function smartOrder(sx: number, sy: number): boolean {
  const zi = zombieAt(sx, sy);
  const k = zi < 0 ? dropAt(sx, sy) : -1;
  const to = smartTarget(zi >= 0, k >= 0);
  if (to === 'zombie' && attackSelected(zi, queued())) {
    resumeIfPaused();
    return true;
  }
  if (to === 'drop' && pickupOrder(k)) {
    resumeIfPaused();
    return true;
  }
  const friend = to === 'ground' ? soldierAt(sx, sy) : null;
  if (friend && rallyOnUnit(friend)) return true;
  const bld = to === 'ground' && !friend ? buildingAt(sx, sy) : null;
  if (bld && (attackSelected(bld, queued()) || garrisonOn(bld))) {
    resumeIfPaused();
    return true;
  }
  if (!groundOrder('move', sx, sy)) return false;
  resumeIfPaused();
  return true;
}

/** Gives the order or skill waiting in `aim` at (sx, sy): an attack aimed at a zombie attacks only it. False when
 *  none waits. */
export function aimedOrder(sx: number, sy: number): boolean {
  const kind = takeAim();
  if (!kind) return false;
  if (kind === 'attack' && attackOrder(sx, sy)) {
    resumeIfPaused();
    return true;
  }
  if (groundAt(sx, sy, _g) !== null && aimedAt(kind, _g.x, _g.z, queued())) resumeIfPaused();
  return true;
}
