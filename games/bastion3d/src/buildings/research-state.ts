// Research lookups shared by production, control, simulation and the command card.
import type { DeputyStyle } from '../data/ai.ts';
import { type Branch, TECH_MAX, TECH_PLAN, TECH_TIME, type TechKey } from '../data/research.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';

type Job = (typeof G.research)[number];

export const researchProgress = (j: Job): number => Math.max(0, Math.min(1, 1 - (j.end - G.time) / TECH_TIME));

export function researchAt(id: BuildingId): Job | undefined {
  for (let i = 0; i < G.research.length; i++) if (G.research[i].id === id) return G.research[i];
  return undefined;
}

export function researching(key: TechKey): boolean {
  for (let i = 0; i < G.research.length; i++) if (G.research[i].key === key) return true;
  return false;
}

export const finalStudy = (key: TechKey): boolean => G.tech[key] === TECH_MAX - 1;
export const studyPick = (key: TechKey, style: DeputyStyle): Branch | undefined =>
  finalStudy(key) ? TECH_PLAN[style][key] : undefined;
