// Small fights and editable lab worlds can step locally. Escalate once on a live map,
// or on sustained step pressure. Never bounce between authorities as the wave recedes.
import type { StepLoop } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { BATTLE_THREAD } from '../data/settings.ts';
import { presentEvents } from '../fx/present.ts';
import { msg, refresh, SESSION } from '../hud/state.ts';
import { rebindSelection } from '../input/selection.ts';
import { BattleClient } from '../parallel/client.ts';
import { type ReplayFile, replayFile } from '../save/replay-play.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { G } from '../sim/game-state.ts';
import { simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { ZS } from '../zombies/zombies.ts';
import { SHOWCASE, TEST } from './env.ts';
import { hintsStep } from './hints.ts';

type Mode = 'auto' | 'worker' | 'main';
let mode: Mode = TEST || SHOWCASE || ['model-lab', 'buildings'].includes(import.meta.env.MODE) ? 'main' : 'auto';
let client: BattleClient | undefined;
let pressure = 0;
let overhead = 0;
let targetTime = 0;
let unavailable = '';
const clock = () => (client?.phase === 'starting' ? client : live());
const live = () => (client?.owns ? client : undefined);

export function leaveBattle(): void {
  client?.close();
  client = undefined;
  pressure = overhead = targetTime = 0;
  unavailable = '';
}

function present(dt: number): void {
  presentEvents();
  if (dt && !TEST) hintsStep(dt);
  if (!dt) refresh();
}

function local(dt: number): void {
  const at = performance.now();
  simStep(dt);
  const ms = performance.now() - at;
  pressure = Math.max(0, pressure + (ms > BATTLE_THREAD.budgetMs ? 2 : -1));
  present(dt);
}
function offload(): boolean {
  return (
    !unavailable &&
    mode !== 'main' &&
    G.founded &&
    !G.over &&
    (mode === 'worker' ||
      ZS.active >= BATTLE_THREAD.attackers ||
      SOL.length >= BATTLE_THREAD.soldiers ||
      pressure >= BATTLE_THREAD.pressure)
  );
}

/** Real cost of receiving and presenting the latest remote steps between display frames. */
export function tickBattle(loop: StepLoop, seconds: number, speed: number): number {
  targetTime += seconds;
  if (!client && offload()) {
    try {
      client = new BattleClient({
        local,
        present,
        paused: () => SESSION.speed === 0,
        changed: refresh,
        recovered: () => rebindSelection(SOL, BLD),
        refuse: (reason) => msg(reason, 'bad'),
      });
    } catch (e) {
      unavailable = String(e);
      console.warn(unavailable);
    }
  }
  const active = clock();
  if (!active) loop.advance(seconds, local);
  else active.tick(loop, seconds, speed);
  const received = (client?.spent ?? 0) - overhead;
  overhead += received;
  return received;
}

export const battleProgress = (): number => live()?.progress ?? 1;
export const renderFraction = (fraction: number): number => clock()?.alpha(fraction) ?? fraction;
export const captureBattle = (): Promise<Save | null> => live()?.save() ?? Promise.resolve(saveGame());
export const captureReplay = (): Promise<ReplayFile | null> => live()?.replay() ?? Promise.resolve(replayFile());

/** Playwright controls injection before either clock has begun to advance. */
export const battleProbe = {
  spent: () => client?.spent ?? 0,
  info: () => ({
    mode,
    targetTime,
    progress: battleProgress(),
    phase: client?.phase ?? 'main',
    reason: unavailable,
    ...client?.stats,
    queue: client?.stats.frames ? client.stats.queue : G.troopWar.queue.length,
  }),
  configure(next: Mode) {
    if (client) throw Error('Configure battle stepping before starting a session');
    mode = next;
  },
  saveGame(): Save {
    if (live()) throw Error('The battle worker owns this match. Use await __dbg.battle.save()');
    return saveGame();
  },
  stateHash(): string {
    if (live()) throw Error('The battle worker owns this match. Use (await __dbg.battle.replay()).hash');
    return stateHash();
  },
  loadGame(save: Save, opts?: { owned?: boolean }) {
    leaveBattle();
    loadGame(save, opts);
  },
  save: captureBattle,
  replay: captureReplay,
};
