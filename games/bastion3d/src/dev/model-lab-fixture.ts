// Scenario setup of the lab pages that show models on stands. No renderer, UI or persistent game state.

import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import type { MapLayer } from '../data/map-layer.ts';
import type { Exhibit } from '../data/model-lab.ts';
import { dropGear } from '../gear/loot.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { mapReset } from '../scenario/triggers.ts';
import { G } from '../sim/game-state.ts';
import { uClear } from '../units/units.ts';
import { zClear, zIndex } from '../zombies/zombies.ts';

function spawn(a: Exhibit) {
  if (!('building' in a)) return;
  const b = placeBuilding(a.building, a.x, a.z, true);
  // show the building itself, not the legion outpost it turns into in a match
  b.host = undefined;
  b.seen = true;
}
function landmarks(items: readonly Exhibit[]) {
  const sites: MapLayer['sites'][number][] = [];
  LAYER.sites = [];
  LAYER.fixed = 0;
  for (const a of items)
    if ('site' in a) {
      sites.push({ id: String(sites.length), kind: a.site, appearance: a.appearance, name: a.name, at: [0, 0] });
      LAYER.sites.push({ x: a.x, z: a.z });
    }
  LAYER.doc = { sites, camps: [], zones: [], triggers: [], features: [] };
  mapReset();
}
/** Isolated lab fixture only. Never change a running match's income or trigger state. */
export function toggleLabSite(item: Exhibit): void {
  if (!('site' in item)) return;
  const k = LAYER.doc?.sites.findIndex((s) => s.kind === item.site && s.appearance === item.appearance) ?? -1;
  if (k < 0) return;
  G.scn.own[k] = +!G.scn.own[k];
  G.scn.prog[k] = G.scn.own[k];
}
export function toggleLabNight(): void {
  G.night = !G.night;
}
/** Clears the match and sets up what the page of the wild shows; the neutral pages bring their own stands. */
export function placeExhibits(items: readonly Exhibit[]): void {
  zClear();
  uClear();
  G.camps = [];
  G.runes.length = 0;
  for (const b of BLD) if (b?.alive) bDestroy(b, true);
  // what the map's own nests and camps leave behind
  G.loot.drops.length = 0;
  for (const item of items) spawn(item);
  landmarks(items);
  if (items.length) G.camps = [0, 1, 2].map((tier) => ({ tier, x: -11 + 4 * tier, z: -7, left: 1, refilledAt: 0 }));
  const loot = items.find((a) => a.name === '掉落物');
  if (loot)
    for (const q of [0, 1, 2, 3, 4] as const)
      dropGear({ base: 'bow', q, lv: 1, aff: [] }, loot.x + (q - 2) * 1.54, loot.z);
  zIndex();
}
