// A post grants building rights once, but sells its troops only while held. Lords stay defeated.

import { ARCANE_PACT } from '../data/arcane-hires.ts';
import { COURT_PACT } from '../data/court-hires.ts';
import type { BuildingDef } from '../data/def-shape.ts';
import { type FrontierSite, frontierSite, HIRES, RECRUITS } from '../data/frontier.ts';
import { GROVE_PACT, type LordUnit, PACT } from '../data/lords.ts';
import { SKY_PACT } from '../data/sky-hires.ts';
import type { UnitKey } from '../data/units.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { BLD } from './buildings.ts';

const fallen = (lord: { camp: number } | null): boolean => !!lord && G.camps[lord.camp]?.left === 0;

const masterFell = (hall: 'court-palace' | 'arcane-palace'): boolean =>
  G.camps.some((c) => c.hall === hall && c.left === 0);
const anyLordFell = (): boolean =>
  fallen(G.furnace) ||
  fallen(G.stag) ||
  masterFell('court-palace') ||
  masterFell('arcane-palace') ||
  !!G.scn.emperorFell;

export function contractNeed(f: number, key: string): string {
  if (key === 'mercenaryCamp' && !G.scn.mercenaries) return why('needLodge');
  if (key !== 'lordAltar') return '';
  if (!anyLordFell()) return why('needLord');
  return BLD.some((b) => b.alive && b.f === f && b.def.key === key) ? why('oneLordAltar') : '';
}

/** The map has the workshop that teaches machines. */
export const hasWorks = (): boolean => !!LAYER.doc?.sites.some((s) => s.appearance === 'sky-works');

/** The map has the college that teaches the towers of the court. */
export const hasCollege = (): boolean => !!LAYER.doc?.sites.some((s) => s.appearance === 'arcane-college');

/** Landmark `site` is on the map and ours. */
export const holdsSite = (site: FrontierSite): boolean =>
  !!LAYER.doc?.sites.some((s, k) => s.appearance === site && !!G.scn.own[k]);

/** Why faction `f` may not raise machine `def` now, or ''. */
export function mechNeed(f: number, { key, mech }: BuildingDef): string {
  if (!mech) return '';
  if (f !== HUMAN) return why('notBuilder');
  if (mech.tier === 'dragon' && !G.scn.emperorFell) return why('needEmperor');
  if (!holdsSite('sky-works')) return why('needWorks');
  if (mech.tier === 'high' && !holdsSite('sky-shrine')) return why('needShrine');
  return capNeed(f, key, mech.cap);
}
function capNeed(f: number, key: string, cap = 0): string {
  if (!cap) return '';
  const n = BLD.reduce((sum, b) => sum + Number(b.alive && b.f === f && b.def.key === key), 0);
  return n < cap ? '' : why('mechCap', cap);
}
/** Why faction `f` may not raise tower `def` of the court now, or ''. */
export function spireNeed(f: number, { key, spire }: BuildingDef): string {
  if (!spire) return '';
  if (f !== HUMAN) return why('notBuilder');
  if (spire.master && !masterFell('arcane-palace')) return why('needMaster');
  if (!holdsSite('arcane-college')) return why('needCollege');
  return capNeed(f, key, spire.cap);
}

export function contracts(f: number, key: string): readonly UnitKey[] {
  if (f !== HUMAN) return [];
  if (key === 'lordAltar') {
    const list: LordUnit[] = [];
    if (fallen(G.furnace)) list.push(...PACT);
    if (fallen(G.stag)) list.push(...GROVE_PACT);
    if (masterFell('court-palace')) list.push(...COURT_PACT);
    if (G.scn.emperorFell) list.push(...SKY_PACT);
    if (masterFell('arcane-palace')) list.push(...ARCANE_PACT);
    return list;
  }
  return HIRES.filter((unit) =>
    LAYER.doc?.sites.some((s, k) => {
      if (!G.scn.own[k]) return false;
      const type = frontierSite(s);
      return type && RECRUITS[type]?.includes(unit);
    }),
  );
}
