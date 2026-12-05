// Template world: every piece of game state in one object; coins are a SoA store with integer slots.
import { createEvents, createSoA, type Events, type Rng, rngStream, type SoA } from '@wc3dev/core';
import { GAME } from './data/game.ts';

const COIN = { x: Float32Array, z: Float32Array };
export type Coin = typeof COIN;

export type Phase = 'ready' | 'play' | 'over';

export type World = {
  /** set again when a save is loaded */
  seed: number;
  phase: Phase;
  /** seconds left in the round */
  time: number;
  score: number;
  /** player position, its value at the previous step (for interpolation) and the move target */
  x: number;
  z: number;
  px: number;
  pz: number;
  tx: number;
  tz: number;
  spawnCd: number;
  readonly coins: SoA<Coin>;
  /** coin placement stream (one stream per subsystem) */
  readonly rng: Rng;
  readonly events: Events;
};

export function createWorld(seed: number): World {
  return {
    seed,
    phase: 'ready',
    time: GAME.duration,
    score: 0,
    x: 0,
    z: 0,
    px: 0,
    pz: 0,
    tx: 0,
    tz: 0,
    spawnCd: GAME.spawnEvery,
    coins: createSoA(COIN, GAME.coinsMax),
    rng: rngStream(seed, 'coins'),
    events: createEvents(64),
  };
}

/** Back to the start of a round with the same seed: same seed + same commands => same game. */
export function resetWorld(w: World): void {
  w.time = GAME.duration;
  w.score = 0;
  w.x = w.z = w.px = w.pz = w.tx = w.tz = 0;
  w.spawnCd = GAME.spawnEvery;
  w.coins.clear();
  w.rng.state = rngStream(w.seed, 'coins').state;
}
