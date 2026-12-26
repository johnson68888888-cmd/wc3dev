// Click, double-click and box selection: which soldier, zombie, building or item on the ground is under a screen point
// or in a rectangle.

import { lootShown } from '../app/prefs.ts';
import { ackZombie } from '../audio/horde-voice.ts';
import { siteSelected } from '../audio/settlement.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { LOOT_VIEW } from '../data/view.ts';
import { refresh } from '../hud/state.ts';
import { toScreen } from '../render/camera.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { ackSelected } from '../units/unit-ack.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { bodyAt } from './body-pick.ts';
import { buildingAt } from './building-pick.ts';
import { boxSelect, clickClears, clickOne, dropPickRatio, inRect, type Rect } from './picking-logic.ts';
import { sel, selClear } from './selection.ts';

export function selectNone(): void {
  selClear();
  refresh();
}

/** Index in G.loot.drops of the drawn item whose gem is nearest to screen point (x, y), within its pick radius; -1 if
 *  none. */
export function dropAt(x: number, y: number): number {
  const drops = G.loot.drops;
  let best = -1;
  let bd = 1;
  for (let k = 0; k < drops.length && k < LOOT_VIEW.max; k++) {
    const d = drops[k];
    if (!lootShown(d.gear.q)) continue;
    const [sx, sy, sz] = toScreen(d.x, LOOT_VIEW.gemY, d.z);
    const r = dropPickRatio(sx, sy, sz, x, y);
    if (r < bd) {
      bd = r;
      best = k;
    }
  }
  return best;
}

const SCREEN = (): Rect => [0, 0, innerWidth, innerHeight];

/** World point (x, z) is drawn inside the screen rectangle (and in front of the camera). */
function onScreen(x: number, z: number, r: Rect): boolean {
  const [sx, sy, sz] = toScreen(x, 1, z);
  return inRect(sx, sy, sz, r);
}

const soldiersIn = (r: Rect, like: Soldier | null): Soldier[] =>
  SOL.filter((s) => s.alive && s.f === HUMAN && (!like || s.def === like.def) && onScreen(s.x, s.z, r));
const buildingsIn = (r: Rect, like: Building | null): Building[] =>
  BLD.filter(
    (b) =>
      b.alive &&
      (like ? b.f === like.f && b.def === like.def && inspectable(b) : b.f === HUMAN) &&
      onScreen(b.x, b.z, r),
  );

/** Selects the soldier or zombie under screen point (x, y), else the building; `add` toggles the
 *  soldier or building into the selection. A double click (`taps` 2) selects every one of that kind on screen. */
export function clickSelect(x: number, y: number, add: boolean, taps = 1): void {
  const { s, row: zi } = bodyAt(x, y);
  if (s) {
    clickOne(sel.units, s, add, taps, !!sel.z, selClear, () => soldiersIn(SCREEN(), s));
    if (sel.units.has(s)) ackSelected('select');
    return;
  }
  const b = zi < 0 ? buildingAt(x, y) : null;
  if (b) {
    clickOne(sel.bs, b, add, taps, !!sel.z, selClear, () => buildingsIn(SCREEN(), b));
    if (sel.bs.has(b)) siteSelected(b);
  } else if (clickClears(add, zi >= 0)) selClear();
  selectFoe(zi);
}

function selectFoe(row: number): void {
  if (row < 0) return;
  sel.z = { id: Z.id[row] as ZombieId, row };
  ackZombie(row);
}
/** The strongest foe in sight inside the rectangle, else -1. */
function foeIn(r: Rect): number {
  let best = -1;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] === ZSTATE.dying || (best >= 0 && Z.mhp[i] <= Z.mhp[best])) continue;
    if (zInSight(i) && onScreen(Z.x[i], Z.z[i], r)) best = i;
  }
  return best;
}

/** Box select: the soldiers drawn inside the rectangle, or the buildings when it holds no soldier (WC3 order), or the
 *  strongest foe when it holds nothing of the player's;
 *  added to the selection with `add` when they are the same sort. */
export function selectInRect(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
  const r: Rect = [x0, y0, x1, y1];
  boxSelect(sel, soldiersIn(r, null), () => buildingsIn(r, null), add, selClear);
  const b = sel.bs.values().next().value;
  if (b) siteSelected(b);
  if (add || b) return;
  if (sel.units.size) ackSelected('select');
  else selectFoe(foeIn(r));
}
