// Replay files round-trip through JSON and end on their recorded hash; a seek equals a straight replay to that step.
import { expect, test } from 'vitest';
import { command, lockCommands } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { createReplayPlayer, parseReplay, type ReplayFile, replayFile } from './replay-play.ts';
import { SAVE_VERSION } from './save.ts';
import { stateHash } from './state-hash.ts';

const STEPS = 500;
const KEY_EVERY = 100;

/** A short live game driven by commands at a few steps, saved as a replay file's text. */
function record(): string {
  newGame(1, 5);
  for (let i = 0; i < STEPS; i++) {
    if (i === 0) expect(command({ t: 'build', key: 'tower', x: 7, z: 7 })).toBe('');
    if (i === 30) expect(command({ t: 'callWave' })).toBe('');
    if (i === 160) expect(command({ t: 'order', kind: 'move', ids: SOL.map((s) => s.id), x: 4, z: -6 })).toBe('');
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  return JSON.stringify(replayFile());
}
const text = record();
const file = parseReplay(text) as ReplayFile;

/** The state hash of a straight replay of `file` to step n. */
function straight(n: number): string {
  replayGame(file.diff, file.seed, file.log, n, file.map);
  return stateHash();
}
function playToEnd(p: ReturnType<typeof createReplayPlayer>): void {
  while (p.step()) EV.clear();
}
function seekTo(p: ReturnType<typeof createReplayPlayer>, n: number): string {
  p.seek(n);
  while (p.seekStep());
  expect(p.target()).toBe(-1);
  expect(G.step).toBe(n);
  return stateHash();
}

test('a replay file round-trips through JSON and plays to its recorded state hash', () => {
  expect(file).toMatchObject({ version: SAVE_VERSION, diff: 1, seed: 5, steps: STEPS });
  expect(file.log.length).toBe(3);
  const p = createReplayPlayer(file, KEY_EVERY);
  expect(p.desync()).toBeNull();
  playToEnd(p);
  expect(G.step).toBe(STEPS);
  expect(stateHash()).toBe(file.hash);
  expect(p.desync()).toBe(false);
  expect(p.step()).toBe(false);
});

test('seeking to step N equals a straight replay to N: back to a keyframe, ahead past the keyframes, forward', () => {
  const p = createReplayPlayer(file, KEY_EVERY);
  expect(seekTo(p, 430)).toBe(straight(430)); // no keyframe beyond 0 yet: simulates from step 0
  const q = createReplayPlayer(file, KEY_EVERY);
  playToEnd(q);
  expect(seekTo(q, 250)).toBe(straight(250)); // back: from keyframe 200
  expect(seekTo(q, 170)).toBe(straight(170)); // back again, past the command at 160
  expect(seekTo(q, 330)).toBe(straight(330)); // forward from where it is
  expect(seekTo(q, 0)).toBe(straight(0));
  expect(seekTo(q, STEPS)).toBe(file.hash);
  expect(q.desync()).toBe(false);
});

test('a replay that ends on another hash is a desync', () => {
  const p = createReplayPlayer({ ...file, hash: 'x' }, KEY_EVERY);
  playToEnd(p);
  expect(p.desync()).toBe(true);
});

test('only replay files of this version parse', () => {
  expect(parseReplay('{')).toBe('不是回放文件');
  expect(parseReplay('{"steps":1}')).toBe('不是回放文件');
  expect(parseReplay(JSON.stringify({ ...file, version: SAVE_VERSION - 1 }))).toMatch('其他版本');
  expect(parseReplay(text)).toEqual(file);
});

test('locked commands are refused and not recorded; the replay still feeds its log', () => {
  const p = createReplayPlayer(file, KEY_EVERY);
  lockCommands('回放中');
  try {
    expect(command({ t: 'callWave' })).toBe('回放中');
    playToEnd(p);
  } finally {
    lockCommands('');
  }
  expect(p.desync()).toBe(false);
});
