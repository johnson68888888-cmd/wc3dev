// Balance runs: one whole game played by the scripted player (autoplay.ts), measured wave by wave.

import { BLD } from '../buildings/buildings.ts';
import { BOT, PLAYTEST } from '../data/autoplay.ts';
import { HERO_KINDS, type HeroKind } from '../data/hero.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import type { GameRules } from '../data/rules.ts';
import { EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { Z, ZS, ZSTATE } from '../zombies/zombies.ts';
import { botThink } from './autoplay.ts';

/** One wave, from its start to the next one's: what got through and what it cost. */
interface WaveReport {
  wave: number;
  /** most active zombies at once, and most within PLAYTEST.inner m of the command centre */
  peak: number;
  inner: number;
  /** lowest hp fraction of the command centre, and of any building */
  cc: number;
  worst: number;
  /** buildings destroyed and soldiers lost (the hero included) */
  lost: number;
  fallen: number;
  kills: number;
  /** at the wave's end */
  soldiers: number;
  buildings: number;
  heroLv: number;
  gold: number;
  wood: number;
}
interface GameReport {
  seed: number;
  diff: number;
  /** 'won', 'lost' or 'timeout' (PLAYTEST.maxTime passed) */
  end: string;
  /** game time s at the end, and the wave it ended in */
  time: number;
  wave: number;
  waves: WaveReport[];
}

function blank(wave: number): WaveReport {
  const r = { wave, peak: 0, inner: 0, cc: 1, worst: 1, lost: 0, fallen: 0, kills: 0 };
  return { ...r, soldiers: 0, buildings: 0, heroLv: 1, gold: 0, wood: 0 };
}

/** Updates the open wave's worst-case numbers after a step. */
function observe(r: WaveReport): void {
  r.peak = Math.max(r.peak, ZS.active);
  let inner = 0;
  const r2 = PLAYTEST.inner * PLAYTEST.inner;
  for (let i = 0; i < Z.n; i++) if (Z.state[i] === ZSTATE.active && Z.x[i] * Z.x[i] + Z.z[i] * Z.z[i] < r2) inner++;
  r.inner = Math.max(r.inner, inner);
  for (const b of BLD) {
    if (!b.alive || !b.done) continue;
    const f = b.hp / b.mhp;
    r.worst = Math.min(r.worst, f);
    if (b.def.key === 'cc') r.cc = Math.min(r.cc, f);
  }
}

const destroyed = (): number => BLD.filter((b) => !b.alive).length;

/** Closes wave report r: totals since its start (kills0 / deaths0 at that time). */
function close(r: WaveReport, kills0: number, deaths0: number): void {
  r.kills = G.kills - kills0;
  r.fallen = G.deaths - deaths0;
  r.soldiers = SOL.filter((s) => s.alive).length;
  r.buildings = BLD.length - destroyed();
  r.heroLv = G.hero.level;
  r.gold = wallet(HUMAN).gold;
  r.wood = wallet(HUMAN).wood;
}

/** Plays one game with the scripted player and hero kind `hero` until it ends or PLAYTEST.maxTime s pass. */
export function playGame(
  seed: number,
  diff: number,
  hero = 'watcher',
  map: MapSpec = DEFAULT_MAP,
  after?: () => void,
  rules?: GameRules,
): GameReport {
  if (!HERO_KINDS.includes(hero as HeroKind)) throw new Error(`no hero kind ${hero}; one of ${HERO_KINDS}`);
  newGame(diff, seed, map, rules);
  const per = Math.round(BOT.think * SIM_HZ);
  const waves: WaveReport[] = [];
  let cur = blank(0);
  let k0 = 0;
  let d0 = 0;
  for (let i = 0; !G.over && G.time < PLAYTEST.maxTime; i++) {
    if (i % per === 0) botThink(hero as HeroKind);
    const gone = destroyed();
    simStep(1 / SIM_HZ);
    after?.();
    EV.clear();
    if (G.wave !== cur.wave) {
      close(cur, k0, d0);
      waves.push(cur);
      cur = blank(G.wave);
      [k0, d0] = [G.kills, G.deaths];
    }
    cur.lost += destroyed() - gone;
    observe(cur);
  }
  close(cur, k0, d0);
  waves.push(cur);
  const end = G.won ? 'won' : G.over ? 'lost' : 'timeout';
  return { seed, diff, end, time: Math.round(G.time), wave: G.wave, waves };
}
