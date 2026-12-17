// Dev console cheats: `__dbg.cheat('gold 500')` parses a line into a recorded `cheat` command (replayable, hashed).

import { BLD } from '../buildings/buildings.ts';
import { HERO } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dropGear } from '../gear/loot.ts';
import { heroUnit } from '../heroes/hero.ts';
import { HUMAN } from '../sim/faction.ts';
import { callWaveNow, DEV, G, wallet } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { type ZType, zIndex, zSpawn } from '../zombies/zombies.ts';

/** What a cheat does; `parseCheat` builds these, `cheatApply` runs them. */
export type CheatOp =
  | { k: 'gold' | 'wood'; n: number }
  | { k: 'wave' | 'levelup'; n: number }
  | { k: 'spawnZ'; type: ZType; n: number }
  | { k: 'spawnU'; unit: UnitKey; n: number }
  | { k: 'loot'; pile: boolean }
  | { k: 'heal' }
  | { k: 'god'; on: boolean };

export interface CheatCmd {
  t: 'cheat';
  op: CheatOp;
}

const MAX_SPAWN = 3500;
const MAX_RES = 1e6;
const SPAWN_ROW = 20;
const SPAWN_GAP = 1.2;
const SPAWN_AHEAD = 10;

const USAGE =
  'usage: gold|wood <n> | wave <1..N> | levelup [n] | spawn zombie|unit <kind> [n] | loot [pile] | heal | god [on|off]';

/** `__dbg.cheat` is live only with `?dev` in the URL or under WebDriver (e2e). */
export const devMode = (search: string, webdriver: boolean): boolean =>
  webdriver || new URLSearchParams(search).has('dev');

/** An integer in [lo, hi] from `s` (`def` when s is absent), else null. */
function int(s: string | undefined, lo: number, hi: number, def?: number): number | null {
  if (s === undefined) return def ?? null;
  const n = Number(s);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
}

const bad = (line: string): string => `bad cheat '${line}': ${USAGE}`;

function parseSpawn(args: string[]): CheatOp | null {
  const [what, kind, count, ...rest] = args;
  const n = int(count, 1, MAX_SPAWN, 1);
  if (n === null || rest.length || !kind) return null;
  if (what === 'zombie' && Object.hasOwn(ZTYPE, kind))
    return { k: 'spawnZ', type: ZTYPE[kind as keyof typeof ZTYPE], n };
  if (what === 'unit' && Object.hasOwn(UDEF, kind)) return { k: 'spawnU', unit: kind as UnitKey, n };
  return null;
}

function parseLoot(args: string[]): CheatOp | null {
  return !args.length || (args.length === 1 && args[0] === 'pile') ? { k: 'loot', pile: !!args.length } : null;
}

function parseOp(verb: string, args: string[]): CheatOp | null {
  const [a, b] = args;
  switch (verb) {
    case 'gold':
    case 'wood': {
      const n = int(a, -MAX_RES, MAX_RES);
      return n === null || b !== undefined ? null : { k: verb, n };
    }
    case 'wave': {
      const n = int(a, 1, G.rules.waves);
      return n === null || b !== undefined ? null : { k: 'wave', n };
    }
    case 'levelup': {
      const n = int(a, 1, HERO.maxLevel - 1, 1);
      return n === null || b !== undefined ? null : { k: 'levelup', n };
    }
    case 'spawn':
      return parseSpawn(args);
    case 'loot':
      return parseLoot(args);
    case 'heal':
      return args.length ? null : { k: 'heal' };
    case 'god':
      return a === undefined || a === 'on' || a === 'off' ? { k: 'god', on: a !== 'off' } : null;
    default:
      return null;
  }
}

/** A cheat line to its command, or an error string (never throws). */
export function parseCheat(line: string): CheatCmd | string {
  const [verb, ...args] = line.trim().toLowerCase().split(/\s+/);
  const op = verb ? parseOp(verb, args) : null;
  return op ? { t: 'cheat', op } : bad(line);
}

/** Why the op can't run now, or ''. */
export function cheatCheck(op: CheatOp): string {
  if (op.k === 'wave' && G.over) return why('noWaves');
  return '';
}

function spawnAt(i: number): [number, number] {
  const h = heroUnit();
  const [ax, az] = h ? [h.x, h.z] : [CAMP.x, CAMP.z];
  return [ax + ((i % SPAWN_ROW) - SPAWN_ROW / 2) * SPAWN_GAP, az + SPAWN_AHEAD + Math.floor(i / SPAWN_ROW) * SPAWN_GAP];
}

function heal(): void {
  for (const s of SOL) if (s.alive) s.hp = s.def.hp;
  for (const b of BLD) if (b.alive && b.done) b.hp = b.mhp;
}

function levelUp(n: number): void {
  const h = G.hero;
  const to = Math.min(h.level + n, HERO.maxLevel);
  if (to > h.level) h.xp = Math.max(h.xp, HERO.xpTo[to - 2]);
}

/** Runs the op on the game state (heroStep applies the level-up on the next step). */
export function cheatApply(op: CheatOp): void {
  switch (op.k) {
    case 'gold':
      wallet(HUMAN).gold += op.n;
      break;
    case 'wood':
      wallet(HUMAN).wood += op.n;
      break;
    case 'wave':
      G.wave = op.n - 1;
      callWaveNow();
      break;
    case 'levelup':
      levelUp(op.n);
      break;
    case 'spawnZ':
      for (let i = 0; i < op.n; i++) zSpawn(op.type, ...spawnAt(i), true, G.wave);
      zIndex();
      break;
    case 'spawnU':
      for (let i = 0; i < op.n; i++) uSpawn(op.unit, ...spawnAt(i));
      break;
    case 'loot': {
      const [x, z] = spawnAt(SPAWN_ROW / 2);
      const gap = SPAWN_GAP * (op.pile ? 0.35 : 3);
      const qualities = [Q.green, Q.blue, Q.purple, Q.orange, Q.purple];
      for (const [i, q] of qualities.entries()) {
        const set = i === qualities.length - 1 ? 'hunter' : undefined;
        dropGear({ base: 'bow', q, lv: 1, aff: [], set }, x + (i - 2) * gap, z);
      }
      break;
    }
    case 'heal':
      heal();
      break;
    case 'god':
      DEV.god = op.on;
      break;
  }
}

/** The console entry: refuses outside dev mode, parses `line`, runs it through `run` (commands.ts `command`).
 *  Returns '' on success, else the reason. */
export function runCheat(line: string, enabled: boolean, run: (c: CheatCmd) => string): string {
  if (!enabled) return 'cheats need ?dev';
  const c = parseCheat(line);
  return typeof c === 'string' ? c : run(c);
}
