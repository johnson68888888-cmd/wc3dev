// The rounds the lab offers for each of the court, and the targets they can be played against.
import { COURT, type CourtId, courtClip } from '../../data/tide.ts';
import type { Move } from '../../tide/court.ts';

export const AIMS = { one: '单体木桩', row: '成排', pack: '扎堆', walk: '移动目标', press: '近身受压' } as const;
export type Target = keyof typeof AIMS;
type Extra = 'idle' | 'walk' | 'passive' | 'hurt' | 'death';
export type RoundKey = Move | Extra;
export interface Round {
  key: RoundKey;
  name: string;
  note: string;
  seconds: number;
}
const PASSIVE: Partial<Record<CourtId, Omit<Round, 'key'>>> = {
  QE: { name: '被动·潮汐王权', note: '三次命中积满潮印，下一击引发一次回流', seconds: 14 },
  T1: { name: '被动·压舱', note: '站稳后推不动；起步的瞬间会被推开', seconds: 7 },
};
/** Seconds after the clip that its water still runs. */
const AFTER: Partial<Record<Move, number>> = { depths: 3.2, mines: 3, veil: 5, mend: 2.2, eddy: 1.6, walls: 1.6 };

export function roundsOf(id: CourtId): Round[] {
  const { blow, skills } = COURT[id];
  const length = (clip: string, k: Move) => courtClip(id, clip).seconds + (AFTER[k] ?? 1.4) + LEAD;
  const list: Round[] = [
    { key: 'idle', name: '待机', note: '', seconds: 9 },
    { key: 'walk', name: '移动', note: '往返行走与转身', seconds: 12 },
    { key: 'blow', name: `普攻·${blow.name}`, note: `${blow.note}；从射程外接近`, seconds: 9 },
  ];
  for (const [k, a] of Object.entries(skills))
    list.push({ key: k as Move, name: a.name, note: a.note, seconds: length(a.clip, k as Move) });
  const p = PASSIVE[id];
  if (p) list.push({ key: 'passive', ...p });
  list.push({ key: 'hurt', name: '受击', note: '', seconds: 5 });
  list.push({ key: 'death', name: '死亡', note: '', seconds: courtClip(id, 'Death').seconds + 4 });
  return list;
}
/** The setting a move is shown best in. */
export const bestTarget = (key: RoundKey): Target =>
  key === 'pierce' ? 'row' : ['eddy', 'walls', 'depths', 'slam', 'mines'].includes(key) ? 'pack' : 'one';

/** Seconds a skill waits for its targets to be seen first. */
export const LEAD = 0.5;
/** Rounds without an enemy. */
export const SOLO: ReadonlySet<string | undefined> = new Set(['idle', 'walk', 'hurt', 'death']);
