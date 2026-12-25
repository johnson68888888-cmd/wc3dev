// Scenario setup for the isolated model lab. No renderer, UI or persistent game state.

import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { setLevel } from '../buildings/upgrade.ts';
import { CANYON_VIEW } from '../data/canyon-lab.ts';
import { LAB_PAGE } from '../data/lab-pages.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { EXHIBITS, type Exhibit } from '../data/model-lab.ts';
import { THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { UDEF } from '../data/units.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { dropGear } from '../gear/loot.ts';
import { DRESSED } from '../scenario/domain-dress.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { mapReset } from '../scenario/triggers.ts';
import { G } from '../sim/game-state.ts';
import { UNIT_KEYS, uClear, uSpawn } from '../units/units.ts';
import { type DomainSpot, domainsReset, drawBorders } from '../world/domain-ground.ts';
import { makeWitch } from '../zombies/witch.ts';
import { makeElite } from '../zombies/zombie-power.ts';
import { Z, ZSTATE, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';

function spawnEnemy(a: Extract<Exhibit, { enemy: string }>) {
  const { x, z } = a;
  const i = zSpawn(ZTYPE[a.enemy], x, z);
  if (i < 0) throw Error('Model lab enemy capacity exceeded');
  if (a.rank === 'witch') makeWitch(i);
  else if (a.rank === 'bloat') Z.rank[i] = ZRANK.bloat;
  else if (a.rank) makeElite(i, ZRANK[a.rank]);
  Z.yaw[i] = Z.pyaw[i] = 0;
}
function spawnBuilding(a: Extract<Exhibit, { building: string }>) {
  const { x, z } = a;
  // Odd footprints snap to half cells. Reuse the preplaced keep even if the catalogue order changes.
  const existing = BLD.find((b) => b.def.key === a.building && Math.abs(b.x - x) <= 0.5 && Math.abs(b.z - z) <= 0.5);
  if (a.building === 'tower') G.doctrines.merlon = true;
  const b = existing ?? placeBuilding(a.building, x, z, a.progress === undefined);
  // show the building itself, not the legion outpost it turns into in a match
  b.host = undefined;
  if (a.progress !== undefined) b.prog = a.progress;
  if (a.level) setLevel(b, a.level);
  if (a.building === 'saw') b.woodRate = 8;
  if (a.building === 'barracks' && b.done) {
    b.queue.push('ranger', 'ranger');
    b.qt = UDEF.ranger.bt - 1.2;
  }
  if (a.building === 'swall') {
    b.hp = b.mhp * 0.29;
    const scarred = placeBuilding('swall', x - 1, z, true);
    scarred.hp = scarred.mhp * 0.62;
    placeBuilding('swall', x + 1, z, true);
  }
  if (a.building === 'tower' || a.building === 'cc') {
    b.garN = b.st.garrison ?? 0;
    for (let i = 0; i < b.garN; i++) {
      b.garU[i] = UNIT_KEYS.indexOf('ranger');
      b.garHp[i] = UDEF.ranger.hp;
    }
  }
  b.seen = true;
}
function spawn(a: Exhibit) {
  const { x, z } = a;
  if ('building' in a) {
    spawnBuilding(a);
  } else if ('unit' in a) {
    const s = uSpawn(a.unit, x, z);
    s.ai = false;
    s.yaw = s.pyaw = 0;
  } else if ('enemy' in a) {
    spawnEnemy(a);
  }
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
function targets(siege: number): void {
  zClear();
  const a = EXHIBITS[siege];
  if ('building' in a && a.building === 'cc') {
    const i = zSpawn(ZTYPE.fat, a.x + 12, a.z);
    if (i >= 0) {
      makeElite(i, ZRANK.champion);
      Z.hp[i] = Z.mhp[i] = 10000;
    }
    zIndex();
    return;
  }
  for (const dx of [-4, 3, 1]) {
    const i = zSpawn(ZTYPE.fat, a.x - (dx === 1 ? 10 : 13) * Math.sign(a.x), a.z - 1 + dx, false);
    if (i >= 0) Z.hp[i] = Z.mhp[i] = 65;
  }
  zIndex();
}
export function engage(siege?: number): void {
  if (siege !== undefined) {
    targets(siege);
    return;
  }
  const count = Z.n;
  for (let i = 0; i < count; i++) {
    if (Z.rank[i] !== ZRANK.witch) continue;
    Z.cast[i] = 1.5;
    for (let j = 0; j < 3; j++) {
      const c = zSpawn(ZTYPE.walker, Z.x[i] + j - 1, Z.z[i] + 1.3);
      if (c >= 0) Z.state[c] = ZSTATE.dying;
    }
  }
  zIndex();
}

export function placeExhibits(siege?: number, canyon = false): void {
  zClear();
  uClear();
  if (canyon) {
    G.camps = [];
    G.runes.length = 0;
    landmarks([]);
    zIndex();
    return;
  }
  if (siege !== undefined) {
    spawn(EXHIBITS[siege]);
    return;
  }
  for (const item of EXHIBITS) spawn(item);
  landmarks(EXHIBITS);
  G.camps = [0, 1, 2].map((tier) => ({ tier, x: -11 + 4 * tier, z: -7, left: 1, refilledAt: 0 }));
  for (const levels of Object.values(G.hero.upgrades)) levels.fill(10);
  const loot = EXHIBITS.find((a) => a.name === '掉落物');
  if (loot)
    for (const q of [0, 1, 2, 3, 4] as const)
      dropGear({ base: 'bow', q, lv: 1, aff: [] }, loot.x + (q - 2) * 1.54, loot.z);
  zIndex();
}

const STAGE_R = 44;
/** The stage of a neutral page lies wholly on that domain's ground, the first page on nobody's. The view paints the
 *  ground only after the match has begun, so what the map had planned is replaced in time. */
export function layGround(): void {
  const stage =
    LAB_PAGE === 'canyon'
      ? { id: 'canyon', view: CANYON_VIEW }
      : LAB_PAGE === 'thornwood'
        ? { id: 'grove', view: THORNWOOD_VIEW }
        : undefined;
  DRESSED.length = 0;
  domainsReset(
    stage
      ? [
          {
            id: stage.id,
            x: stage.view.x,
            z: stage.view.z,
            r: STAGE_R,
            lv: 0,
            away: 0,
            whole: true,
            march: false,
            held: [],
            sites: [],
            camps: [],
          } as DomainSpot,
        ]
      : [],
  );
  drawBorders();
}
