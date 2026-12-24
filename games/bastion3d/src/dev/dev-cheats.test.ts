// Dev cheats: parsing, errors, the dev gate, effects through the command queue, replay determinism.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { WAVES } from '../data/game.ts';
import { HERO } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { ZTYPE } from '../data/zombies.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { DEV, G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL, uDamage } from '../units/units.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { devMode, parseCheat, runCheat } from './dev-cheats.ts';
import { freshGame, runSim } from './test-fixtures.ts';

const cheat = (line: string): string => runCheat(line, true, command);

test('loot comparison uses the command queue and keeps the set distinct', () => {
  freshGame();
  expect(cheat('loot random')).not.toBe('');
  for (const line of ['loot', 'loot pile']) expect(cheat(line)).toBe('');
  const drops = G.loot.drops;
  expect(drops.slice(0, 4).map((d) => d.gear.q)).toEqual([Q.green, Q.blue, Q.purple, Q.orange]);
  expect(drops[4].gear.set).toBe('hunter');
  expect(drops[4].x - drops[0].x).toBeGreaterThan(drops[9].x - drops[5].x);
});

test('parse: every verb gives a cheat command', () => {
  expect(parseCheat('gold 500')).toEqual({ t: 'cheat', op: { k: 'gold', n: 500 } });
  expect(parseCheat('  WOOD -20 ')).toEqual({ t: 'cheat', op: { k: 'wood', n: -20 } });
  expect(parseCheat('wave 5')).toEqual({ t: 'cheat', op: { k: 'wave', n: 5 } });
  expect(parseCheat('levelup')).toEqual({ t: 'cheat', op: { k: 'levelup', n: 1 } });
  expect(parseCheat('levelup 3')).toEqual({ t: 'cheat', op: { k: 'levelup', n: 3 } });
  expect(parseCheat('spawn zombie fat 20')).toEqual({ t: 'cheat', op: { k: 'spawnZ', type: ZTYPE.fat, n: 20 } });
  expect(parseCheat('spawn unit ranger')).toEqual({ t: 'cheat', op: { k: 'spawnU', unit: 'ranger', n: 1 } });
  expect(parseCheat('heal')).toEqual({ t: 'cheat', op: { k: 'heal' } });
  expect(parseCheat('god')).toEqual({ t: 'cheat', op: { k: 'god', on: true } });
  expect(parseCheat('god off')).toEqual({ t: 'cheat', op: { k: 'god', on: false } });
});

test('seal brings all five calamities in so many seconds; slay fells the king and the father', () => {
  freshGame();
  for (const line of ['seal 5', 'seal 9 9', 'slay now']) expect(typeof parseCheat(line), line).toBe('string');
  expect(cheat('seal 20')).toBe('');
  expect(G.unsealed.cradles.map((c) => c.due - G.time)).toEqual([20, 20, 20, 20, 20]);
  expect(cheat('seal')).toBe('');
  expect(G.unsealed.cradles).toHaveLength(5);
  const king = zSpawn(ZTYPE.boss, 40, 40);
  expect(cheat('slay')).toBe('');
  expect(Z.state[king]).toBe(ZSTATE.dying);
});

test('parse: unknown or malformed lines return an error string, never throw', () => {
  const lines = ['', '   ', 'xyzzy', 'gold', 'gold abc', 'gold 1.5', 'gold 5 6', `wave ${WAVES + 1}`, 'wave 0'];
  lines.push('levelup 0', `levelup ${HERO.maxLevel}`, 'spawn', 'spawn zombie', 'spawn zombie nope 3', 'spawn unit x');
  lines.push(
    'spawn zombie walker 0',
    'spawn zombie walker 99999',
    'heal now',
    'god maybe',
    'constructor',
    '__proto__ 1',
    'spawn zombie constructor',
    'spawn zombie __proto__',
    'spawn unit constructor',
    'spawn unit tostring',
  );
  for (const l of lines) {
    const r = parseCheat(l);
    expect(typeof r, l).toBe('string');
  }
});

test('disabled outside dev mode; dev mode is ?dev or webdriver', () => {
  freshGame();
  const gold = wallet(HUMAN).gold;
  const n = CMD.log.length;
  expect(runCheat('gold 500', false, command)).not.toBe('');
  expect([wallet(HUMAN).gold, CMD.log.length]).toEqual([gold, n]);
  expect(devMode('', false)).toBe(false);
  expect(devMode('?x=1', false)).toBe(false);
  expect(devMode('?dev', false)).toBe(true);
  expect(devMode('', true)).toBe(true);
});

test('gold, wood, spawn, heal, god, levelup, wave change the game and are logged', () => {
  freshGame();
  const [gold, wood, logged] = [wallet(HUMAN).gold, wallet(HUMAN).wood, CMD.log.length];
  expect(cheat('gold 500')).toBe('');
  expect(cheat('wood 70')).toBe('');
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood]).toEqual([gold + 500, wood + 70]);

  const z = Z.n;
  expect(cheat('spawn zombie runner 7')).toBe('');
  expect(Z.n).toBe(z + 7);
  const s = SOL.length;
  expect(cheat('spawn unit ranger 3')).toBe('');
  expect(SOL.length).toBe(s + 3);

  const sol = SOL.find((u) => u.alive);
  if (!sol) throw new Error('no soldier');
  sol.hp = 1;
  const keep = BLD.find((b) => b.alive && b.done);
  if (!keep) throw new Error('no building');
  keep.hp = 1;
  expect(cheat('heal')).toBe('');
  expect([sol.hp, keep.hp]).toEqual([sol.def.hp, keep.mhp]);

  expect(cheat('god')).toBe('');
  sol.hp = sol.def.hp;
  uDamage(sol, 1e6, 'normal');
  expect(sol.alive).toBe(true);
  expect(cheat('god off')).toBe('');
  expect(DEV.god).toBe(false);

  G.hero.level = 1;
  G.hero.xp = 0;
  expect(cheat('levelup 3')).toBe('');
  expect(G.hero.xp).toBe(HERO.xpTo[3 - 1]);

  expect(cheat('wave 4')).toBe('');
  expect(G.wave).toBe(3);
  expect(G.nextWave).toBe(G.time);

  expect(CMD.log.length).toBe(logged + 9);
  expect(CMD.log.slice(-1)[0].cmd.t).toBe('cheat');
});

test('replaying the logged cheats from the same seed gives the same state hash', () => {
  freshGame();
  cheat('gold 123');
  cheat('spawn zombie walker 5');
  runSim(1);
  cheat('spawn unit sniper 2');
  cheat('levelup 2');
  runSim(1);
  const log = CMD.log.map((e) => ({ ...e }));
  const hash = stateHash();
  expect(log.map((e) => e.step)).toEqual([0, 0, G.step / 2, G.step / 2]);

  freshGame();
  for (const e of log) {
    if (e.step > G.step) runSim((e.step - G.step) / SIM_HZ);
    expect(command(e.cmd)).toBe('');
  }
  runSim((2 * SIM_HZ - G.step) / SIM_HZ);
  expect(stateHash()).toBe(hash);
});
