// The barracks armoury spends materials, then legion points. No inventory operations.

import type { CommandTable } from '@wc3dev/core';
import { type ForgeTrack, LEGION } from '../data/forge.ts';
import type { Branch, TechKey } from '../data/research.ts';
import type { Doctrine, ResearchKey } from '../data/studies.ts';
import { t } from '../i18n/t.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { BLD } from './buildings.ts';
import { cancelStudy, techApply, techCheck } from './research.ts';
import { researchAt } from './research-state.ts';

export type StudyCmd = { t: 'research'; id: BuildingId; key: TechKey | Doctrine; pick?: Branch };
type SmeltCmd = { t: 'smelt'; id: BuildingId; mat: keyof typeof LEGION.batch };
type BoostCmd = { t: 'legion'; id: BuildingId; track: ForgeTrack };
export type ArmouryCmd = StudyCmd | { t: 'cancelResearch'; id: BuildingId; key?: ResearchKey } | SmeltCmd | BoostCmd;

function armoryReady(id: BuildingId): boolean {
  const b = BLD[id];
  return Number.isInteger(id) && b?.f === HUMAN && b.alive && b.done && b.def.key === 'barracks';
}

function remaining(track: ForgeTrack): number {
  let n = 0;
  for (let i = G.legion[track]; i < LEGION.costs.length; i++) n += LEGION.costs[i];
  return n;
}

export function legionCheck(c: SmeltCmd | BoostCmd): string {
  if (!armoryReady(c.id)) return why('needBld', t`兵营`);
  const l = G.legion;
  if (c.t === 'smelt') {
    if (c.mat !== 'scrap') return why('noChoice');
    if (l.points >= remaining('dmg') + remaining('speed')) return why('forgeFull');
    return G.mats[c.mat] >= LEGION.batch[c.mat] ? '' : why('noMats');
  }
  if (c.track !== 'dmg' && c.track !== 'speed') return why('noChoice');
  const cost = LEGION.costs[l[c.track]];
  if (!cost) return why('forgeFull');
  return l.points >= cost ? '' : why('noForgePoints');
}

export const ARMOURY_COMMANDS: CommandTable<typeof G, ArmouryCmd> = {
  research: { validate: (_w, c) => techCheck(c) || null, apply: (_w, c) => techApply(c) },
  cancelResearch: {
    validate: (_w, c) =>
      Number.isInteger(c.id) && BLD[c.id]?.alive && BLD[c.id].f === HUMAN && researchAt(c.id, c.key)
        ? null
        : why('cantCancel'),
    apply: (_w, c) => cancelStudy(c.id, c.key),
  },
  smelt: {
    validate: (_w, c) => legionCheck(c) || null,
    apply: (_w, c) => {
      G.mats[c.mat] -= LEGION.batch[c.mat];
      G.legion.points++;
    },
  },
  legion: {
    validate: (_w, c) => legionCheck(c) || null,
    apply: (_w, c) => {
      G.legion.points -= LEGION.costs[G.legion[c.track]];
      G.legion[c.track]++;
    },
  },
};
