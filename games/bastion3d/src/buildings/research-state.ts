// Research lookups shared by production, control, simulation and the command card.

import type { DeputyStyle } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { type Branch, SPECIALTY, TECH_DEF, TECH_MAX, TECH_PLAN, TECH_TIME, type TechKey } from '../data/research.ts';
import { DOCTRINES, isDoctrine, isProject, type ResearchKey } from '../data/studies.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';

type Job = (typeof G.research)[number];

export const researchProgress = (j: Job): number =>
  Math.max(0, Math.min(1, 1 - (j.end - G.time) / (j.seconds ?? TECH_TIME)));

export function researchAt(id: BuildingId, key?: ResearchKey): Job | undefined {
  for (let i = 0; i < G.research.length; i++) {
    const j = G.research[i];
    if (j.id === id && (key === undefined ? !isProject(j.key) : j.key === key)) return j;
  }
  return undefined;
}

export function researching(key: ResearchKey): boolean {
  for (let i = 0; i < G.research.length; i++) if (G.research[i].key === key) return true;
  return false;
}

export const finalStudy = (key: TechKey): boolean => G.tech[key] === TECH_MAX - 1;
export const studyPick = (key: TechKey, style: DeputyStyle): Branch | undefined =>
  finalStudy(key) ? TECH_PLAN[style][key] : undefined;

/** 「精钢武器 精研 2」: level `lv` of a track past its fixed ones. */
const refineName = (key: TechKey, lv: number): string => t`${TECH_DEF[key].name} 精研 ${lv - TECH_MAX}`;

export function jobName(j: Job): string {
  const k = j.key;
  if (isDoctrine(k)) return DOCTRINES[k].name;
  if (isProject(k)) return t`${BDEF[k].name} ${(G.projects[k] ?? 1) + 1} 级`;
  if (G.tech[k] >= TECH_MAX) return refineName(k, G.tech[k] + 1);
  return j.pick === undefined ? TECH_DEF[k].name : SPECIALTY[k][j.pick];
}
