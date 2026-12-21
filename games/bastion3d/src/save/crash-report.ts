// Crash report: what a developer needs to replay a run (seed, map, difficulty, recent commands, state hash) as JSON.
import type { Recorded } from '@wc3dev/core';
import type { MapSpec } from '../data/map.ts';
import { t } from '../i18n/t.ts';
import type { Cmd } from '../sim/commands.ts';
import { CMD } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { stateHash } from './state-hash.ts';

/** How many of the latest commands a report carries. */
export const REPORT_COMMANDS = 50;

export interface CrashReport {
  build: string;
  seed: number;
  difficulty: number;
  map: MapSpec;
  /** Game seconds, and the sim steps run so far (the `steps` argument of replayGame). */
  time: number;
  step: number;
  hash: string;
  /** Commands older than the carried ones; > 0 means the report alone does not replay from the start. */
  skipped: number;
  commands: Recorded<Cmd>[];
}

export interface CrashSource {
  build: string;
  seed: number;
  diff: number;
  map: MapSpec;
  time: number;
  step: number;
  hash: string;
  log: readonly Recorded<Cmd>[];
}

/** The report for a game state: the last `limit` commands of its log. */
export function buildCrashReport(src: CrashSource, limit = REPORT_COMMANDS): CrashReport {
  const skipped = Math.max(0, src.log.length - limit);
  return {
    build: src.build,
    seed: src.seed,
    difficulty: src.diff,
    map: src.map,
    time: src.time,
    step: src.step,
    hash: src.hash,
    skipped,
    commands: src.log.slice(skipped).map((r) => structuredClone(r)),
  };
}

/** The live game's report as JSON text, for the error box; never throws (the box must still show the error). */
export function crashContext(build: string): string {
  try {
    const src: CrashSource = {
      build,
      seed: G.seed,
      diff: G.diff,
      map: G.map,
      time: Math.round(G.time * SIM_HZ) / SIM_HZ,
      step: G.step,
      hash: stateHash(),
      log: CMD.log,
    };
    return JSON.stringify(buildCrashReport(src));
  } catch (e) {
    return t`报告生成失败：${(e as Error).message}`;
  }
}
