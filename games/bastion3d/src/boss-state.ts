// Boss act state (what the boss is doing; the view replays it) and its death; no sim imports beyond the state.
import { E, EV } from './events.ts';
import { G } from './game-state.ts';

export type BossAct = 'idle' | 'walk' | 'attack' | 'roar';

/** act: 'idle' | 'walk' | 'attack' | 'roar'; t = seconds into it; seq bumps on every new act (the view replays it). */
export const BOSS = { act: 'idle' as BossAct, t: 0, fired: false, seq: 0, atkCd: 0, roarT: 0 };

export function bossReset(): void {
  Object.assign(BOSS, { act: 'idle', t: 0, fired: false, seq: 0, atkCd: 0, roarT: 0 });
}
export function bossPlay(act: BossAct): void {
  if (BOSS.act === act && (act === 'idle' || act === 'walk')) return;
  BOSS.act = act;
  BOSS.t = 0;
  BOSS.fired = false;
  BOSS.seq++;
}
/** Boss spawned: it enters roaring. */
export function bossSpawned(): void {
  BOSS.roarT = 0;
  bossPlay('roar');
}
/** The boss zombie died at (x, z): the game can be won now. */
export function bossDied(x: number, z: number): void {
  G.bossDead = true;
  bossPlay('idle');
  EV.emit(E.bossDie, x, 0, z);
}
