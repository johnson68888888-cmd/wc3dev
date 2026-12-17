// Boss act state (what the boss is doing; the view replays it) and its death; no sim imports beyond the state.
import { BOSS_PHASE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';

export type BossAct = 'idle' | 'walk' | 'attack' | 'roar';

/** act: 'idle' | 'walk' | 'attack' | 'roar'; phase: 1..3; chargeT/chargeCd/novaCd drive phase 2-3 abilities. */
export const BOSS = {
  act: 'idle' as BossAct,
  t: 0,
  fired: false,
  seq: 0,
  atkCd: 0,
  roarT: 0,
  phase: 1,
  chargeT: 0,
  chargeCd: 8,
  novaCd: 6,
};

export function bossReset(): void {
  Object.assign(BOSS, {
    act: 'idle',
    t: 0,
    fired: false,
    seq: 0,
    atkCd: 0,
    roarT: 0,
    phase: 1,
    chargeT: 0,
    chargeCd: 8,
    novaCd: 6,
  });
}
export function bossPlay(act: BossAct): void {
  if (BOSS.act === act && (act === 'idle' || act === 'walk')) return;
  BOSS.act = act;
  BOSS.t = 0;
  BOSS.fired = false;
  BOSS.seq++;
}
/** Boss spawned: it enters roaring in phase 1. */
export function bossSpawned(): void {
  BOSS.roarT = 0;
  BOSS.phase = 1;
  BOSS.chargeT = 0;
  BOSS.chargeCd = 8;
  BOSS.novaCd = 6;
  bossPlay('roar');
}
/** The boss comes out enraged (its lair fell): phase 3 at once, charging. */
export function bossEnrage(): void {
  BOSS.phase = 3;
  BOSS.novaCd = 2;
  BOSS.chargeCd = 0;
}
/** Record the king's death. On Hell the succession still blocks victory. */
export function bossDied(x: number, z: number): void {
  G.bossDead = true;
  bossPlay('idle');
  EV.emit(E.bossDie, x, 0, z);
}

/** The boss's walking pace factor outside a charge: enraged in phase 3. */
export const bossPace = (): number => (BOSS.phase >= 3 ? BOSS_PHASE.p3Spd : 1);
