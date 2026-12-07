// Game state shared by every sim module: resources, wave clock, win / lose flags; no sim imports (a leaf).
import { ECO_TICK, FIRST_WAVE, START, WAVES } from './data/game.ts';
import { DEFAULT_MAP, type MapSpec } from './data/map.ts';
import { E, EV } from './events.ts';
import type { ZombieId } from './ids.ts';
import type { ZType } from './zombies.ts';

/** A queued wave zombie: map side 0..3, zombie type, spawn time. */
interface Spawn {
  side: number;
  type: ZType;
  t: number;
}

/** Everything a new game resets. */
export function freshState(diff: number, seed: number, map: MapSpec) {
  return {
    over: false,
    won: false,
    time: 0,
    step: 0,
    seed,
    diff,
    /** the map this game is played on (grid.ts genMap) */
    map: { ...map } as MapSpec,
    gold: START.gold as number,
    wood: START.wood as number,
    popCap: 0,
    incG: 0,
    incW: 0,
    ecoT: ECO_TICK as number,
    dirtyEco: true,
    wave: 0,
    nextWave: FIRST_WAVE as number,
    kills: 0,
    deaths: 0,
    infected: 0,
    warned: false,
    lastInfMsg: -99,
    spawnQ: [] as Spawn[],
    /** wave spawn cells per map side, fixed when a wave starts */
    sideCells: [] as number[][],
    bossId: -1 as ZombieId | -1,
    bossDead: false,
    finalSpawned: false,
    bossSpawnT: 0,
    bossSide: 0,
    /** wave zombies still alive once the final wave and boss are out */
    waveLeft: 0,
  };
}

/** The game's own state (saved, hashed, reset by newGame); freshState's literal is the type. */
export type Game = ReturnType<typeof freshState>;
export const G: Game = freshState(1, 1, DEFAULT_MAP);

/** Starts the next wave now (the warning is skipped). */
export function callWaveNow(): void {
  if (G.wave >= WAVES || G.over) return;
  G.nextWave = G.time;
  G.warned = true;
}

export function gameOver(win: boolean): void {
  if (G.over) return;
  G.over = true;
  G.won = win;
  EV.emit(E.gameOver, 0, 0, 0, win ? 1 : 0);
}
