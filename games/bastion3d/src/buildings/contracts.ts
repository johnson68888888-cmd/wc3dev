// A post grants building rights once, but sells its troops only while held. Lords stay defeated.

import { COURT_PACT } from '../data/court-hires.ts';
import { frontierSite, HIRES, RECRUITS } from '../data/frontier.ts';
import { GROVE_PACT, type LordUnit, PACT } from '../data/lords.ts';
import { SKY_PACT } from '../data/sky-hires.ts';
import type { UnitKey } from '../data/units.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { BLD } from './buildings.ts';

const fallen = (lord: { camp: number } | null): boolean => !!lord && G.camps[lord.camp]?.left === 0;

const empressFell = (): boolean => G.camps.some((c) => c.hall === 'court-palace' && c.left === 0);

export function contractNeed(f: number, key: string): string {
  if (key === 'mercenaryCamp' && !G.scn.mercenaries) return why('needLodge');
  if (key !== 'lordAltar') return '';
  if (!fallen(G.furnace) && !fallen(G.stag) && !empressFell() && !G.scn.emperorFell) return why('needLord');
  return BLD.some((b) => b.alive && b.f === f && b.def.key === key) ? why('oneLordAltar') : '';
}

export function contracts(f: number, key: string): readonly UnitKey[] {
  if (f !== HUMAN) return [];
  if (key === 'lordAltar') {
    const list: LordUnit[] = [];
    if (fallen(G.furnace)) list.push(...PACT);
    if (fallen(G.stag)) list.push(...GROVE_PACT);
    if (empressFell()) list.push(...COURT_PACT);
    if (G.scn.emperorFell) list.push(...SKY_PACT);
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
