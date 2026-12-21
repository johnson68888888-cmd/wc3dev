// Replay files (seed, map, difficulty, command log, end hash) and their playback: steps, keyframes, seeking.
import type { Recorded } from '@wc3dev/core';
import type { MapSpec } from '../data/map.ts';
import { DEFAULT_RULES, type GameRules } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { CMD, type Cmd } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { loadGame, SAVE_VERSION, type Save, saveGame } from './save.ts';
import { stateHash } from './state-hash.ts';

/** A whole game from its start: replaying `log` for `steps` steps on (diff, seed, map) ends at state `hash`. */
export interface ReplayFile {
  /** SAVE_VERSION of the game that wrote it: the sim of another version plays it differently */
  version: number;
  diff: number;
  seed: number;
  map: MapSpec;
  rules?: GameRules;
  log: Recorded<Cmd>[];
  steps: number;
  hash: string;
}

/** The live game as a replay file (between steps). */
export function replayFile(): ReplayFile {
  return {
    version: SAVE_VERSION,
    diff: G.diff,
    seed: G.seed,
    map: structuredClone(G.map),
    rules: structuredClone(G.rules),
    log: structuredClone([...CMD.log]),
    steps: G.step,
    hash: stateHash(),
  };
}

/** A replay file's text as a file, or why it can't play. */
export function parseReplay(text: string): ReplayFile | string {
  let f: Partial<ReplayFile> | null;
  try {
    f = JSON.parse(text) as Partial<ReplayFile> | null;
  } catch {
    return t`不是回放文件`;
  }
  const ok =
    typeof f === 'object' &&
    f !== null &&
    Array.isArray(f.log) &&
    typeof f.map === 'object' &&
    Number.isInteger(f.steps) &&
    Number.isInteger(f.seed) &&
    typeof f.diff === 'number' &&
    typeof f.hash === 'string';
  if (!ok) return t`不是回放文件`;
  if (f?.version !== SAVE_VERSION) return t`回放来自其他版本的游戏，无法播放`;
  return f as ReplayFile;
}

export interface ReplayPlayer {
  readonly file: ReplayFile;
  /** Runs one recorded step (its events stay in EV for the caller); false at the end. */
  step(): boolean;
  /** Heads for step `to`: restores the nearest keyframe at or before it unless the game is already on the way;
   *  seekStep runs the rest. */
  seek(to: number): void;
  /** One re-simulated step toward the seek target (events dropped); false once it is reached. */
  seekStep(): boolean;
  /** The seek target, or -1 when not seeking. */
  target(): number;
  /** After the last step: whether its state hash differs from the recorded one; null before. */
  desync(): boolean | null;
}

/** Starts `file` (a new game at step 0) with a keyframe (saveGame) every `keyEvery` steps it passes. */
export function createReplayPlayer(file: ReplayFile, keyEvery: number): ReplayPlayer {
  const keys: Save[] = [];
  const log = file.log;
  let next = 0;
  let target = -1;
  let end: boolean | null = null;
  // the state at step n has every command recorded at steps <= n applied (as replayGame does)
  const arrive = (): void => {
    while (next < log.length && log[next].step <= G.step) CMD.push(log[next++].cmd);
    CMD.flush(G, G.step);
    if (G.step % keyEvery === 0 && !keys[G.step / keyEvery]) keys[G.step / keyEvery] = saveGame();
    if (G.step === file.steps) end = stateHash() !== file.hash;
  };
  const advance = (): void => {
    simStep(1 / SIM_HZ);
    arrive();
  };
  newGame(file.diff, file.seed, file.map, file.rules ?? DEFAULT_RULES);
  arrive();
  return {
    file,
    step() {
      if (G.step >= file.steps) return false;
      advance();
      return true;
    },
    seek(to) {
      const t = Math.max(0, Math.min(file.steps, Math.round(to)));
      // keys fill in order from step 0, so they are always a prefix
      const k = Math.min(Math.floor(t / keyEvery), keys.length - 1);
      const from = k * keyEvery;
      if (G.step > t || G.step < from) {
        loadGame(keys[k]);
        next = 0;
        while (next < log.length && log[next].step <= from) next++;
      }
      target = G.step < t ? t : -1;
    },
    seekStep() {
      if (target < 0) return false;
      advance();
      EV.clear();
      if (G.step >= target) target = -1;
      return target >= 0;
    },
    target: () => target,
    desync: () => end,
  };
}
