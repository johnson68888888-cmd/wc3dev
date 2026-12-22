// Faction lookups for the rules (design/horde-buildings.md 2.4): relations as flat tables (hot loops read them),
// who builds or fields a key, which faction the person at this computer plays, which walks the flow field.

import type { BuildingKey } from '../data/buildings.ts';
import { FACTION_COUNT, FACTIONS, type FactionDef, type FactionId, RELATION, RELATIONS } from '../data/factions.ts';
import type { UnitKey } from '../data/units.ts';

const FC = FACTION_COUNT;
/** [a * FACTION_COUNT + b]: 1 when a may attack b (enemy or neutral; hot loops read hitRow(a) + b), when they are
 *  enemies, when allied. */
export const CAN_HIT = new Uint8Array(FC * FC);
const ENEMY = new Uint8Array(FC * FC);
const ALLY = new Uint8Array(FC * FC);
for (let a = 0; a < FC; a++)
  for (let b = 0; b < FC; b++) {
    const r = RELATIONS[a][b];
    CAN_HIT[a * FC + b] = r === RELATION.ally ? 0 : 1;
    ENEMY[a * FC + b] = r === RELATION.enemy ? 1 : 0;
    ALLY[a * FC + b] = r === RELATION.ally ? 1 : 0;
  }

/** a may attack b: its units target b's units and buildings (neutral ones too: they fight back). */
export const canHit = (a: number, b: number): boolean => CAN_HIT[a * FC + b] === 1;
/** Faction a's row in CAN_HIT. */
export const hitRow = (a: number): number => a * FC;
/** a and b are enemies: a's crowds march on b's buildings, b's fall wins the game for a. */
export const isEnemy = (a: number, b: number): boolean => ENEMY[a * FC + b] === 1;
/** a and b are on one side (a faction is its own ally): they win and lose together. */
export const isAlly = (a: number, b: number): boolean => ALLY[a * FC + b] === 1;

const ids = (pick: (d: FactionDef) => boolean): FactionId[] =>
  FACTIONS.flatMap((d, f) => (pick(d) ? [f as FactionId] : []));
const only = (pick: (d: FactionDef) => boolean, what: string): FactionId => {
  const f = ids(pick);
  if (f.length !== 1) throw new Error(`data/factions.ts: exactly one faction must be ${what}, found ${f.length}`);
  return f[0];
};

/** The faction the person at this computer plays: their commands, wallet, HUD and hero. */
export const HUMAN: FactionId = only((d) => d.lead === 'player', "led by the player (lead: 'player')");
export const SUPPORT_F = only((d) => d.lead === 'brain' && isAlly(HUMAN, FACTIONS.indexOf(d)), 'an allied settlement');
/** The faction whose crowds walk the flow field (world/flow.ts) and fill the waves. */
export const FLOW_F: FactionId = only((d) => d.flow, 'flow');
/** Nobody's side: it fights whoever comes near and is nobody's enemy by itself. */
export const NEUTRAL_F: FactionId = only((d) => d.key === 'neutral', 'neutral');
/** The faction that holds the map's camps (zombies/camps.ts). */
export const CAMP_F: FactionId = only((d) => d.camps, 'camps');

/** The first faction whose row lists each key (a building or soldier made without a faction is theirs). */
const owners = (list: (d: FactionDef) => readonly string[]): ReadonlyMap<string, FactionId> => {
  const m = new Map<string, FactionId>();
  for (let f = FC - 1; f >= 0; f--) for (const k of list(FACTIONS[f])) m.set(k, f as FactionId);
  return m;
};
const BUILDER = owners((d) => d.builds);
const FIELDER = owners((d) => d.units);
const owner = (m: ReadonlyMap<string, FactionId>, key: string): FactionId => {
  const f = m.get(key);
  if (f === undefined) throw new Error(`data/factions.ts: no faction lists ${key}`);
  return f;
};
/** The faction whose row lists building `key`. */
export const builderOf = (key: BuildingKey): FactionId => owner(BUILDER, key);
/** The faction whose row lists soldier `key`. */
export const fielderOf = (key: UnitKey): FactionId => owner(FIELDER, key);

/** Faction f's bit in the territory grid (world/grid.ts terrData holds one bit per faction). */
export const terrBit = (f: number): number => 1 << f;
/** Bits of the factions that claim ground around their buildings (terr: 'ring'). */
export const TERR_RING = FACTIONS.reduce((m, d, f) => (d.terr === 'ring' ? m | terrBit(f) : m), 0);
/** Bits of the factions whose ground spreads from their buildings (terr: 'spread', buildings/rot.ts). */
export const TERR_SPREAD = FACTIONS.reduce((m, d, f) => (d.terr === 'spread' ? m | terrBit(f) : m), 0);
/** [f]: bits of faction f's enemies; f builds on none of their ground. */
export const FOE_TERR = FACTIONS.map((_, f) => FACTIONS.reduce((m, _d, g) => (isEnemy(f, g) ? m | terrBit(g) : m), 0));
/** Faction f holds cell c of a territory grid. */
export const holds = (terr: Uint8Array, c: number, f: number): boolean => (terr[c] & terrBit(f)) !== 0;
