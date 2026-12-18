// Headquarters levels run separately from fort research and keep existing damage, income and garrisons.
import { expect, test } from 'vitest';
import { TECH_TIME } from '../data/research.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { BLD } from './buildings.ts';
import { upgradeCheck } from './upgrade.ts';

function base() {
  freshGame(true);
  const b = BLD[0];
  expect(b.def.key).toBe('cc');
  b.hp *= 0.8;
  return b;
}
test('keep: independent queues with exact cancellation refunds', () => {
  const { id } = base();
  const w = wallet(HUMAN);
  const build = { t: 'upgrade', id } as const;
  const study = { t: 'research', id, key: 'fort' } as const;
  expect(command(build)).toBe('');
  expect([w.gold, w.wood]).toEqual([4700, 4800]);
  expect(command(study)).toBe('');
  expect(command(build)).toBe('mainBusy');
  expect(command(study)).toBe('mainBusy');
  expect(command({ t: 'cancelResearch', id, key: 'cc' })).toBe('');
  expect(G.research.map((j) => j.key)).toEqual(['fort']);
  expect(command({ t: 'cancelResearch', id })).toBe('');
  expect([w.gold, w.wood]).toEqual([5000, 5000]);
  expect(command(study)).toBe('');
  expect(command(build)).toBe('');
});
test('keep: jobs survive load, retain damage fraction, increase revenue and open two more slots per tier', () => {
  const { id } = base();
  for (const lv of [2, 3]) {
    expect(command({ t: 'upgrade', id })).toBe('');
    runSim(1);
    expect(BLD[id].lv).toBe(lv - 1);
    const save = saveGame();
    runSim(TECH_TIME);
    const hash = stateHash();
    loadGame(save);
    runSim(TECH_TIME);
    expect(stateHash()).toBe(hash);
    const b = BLD[id];
    expect(b.hp / b.mhp).toBeCloseTo(0.8);
    expect([b.lv, b.mhp, b.st.garrison, b.st.pop, b.st.terr]).toEqual([lv, lv * 2000, 2 + lv * 2, 5 + lv * 5, 26]);
    expect([G.income[HUMAN].gold, G.income[HUMAN].wood]).toEqual([6 + lv * 4, 3 + lv * 2]);
  }
  expect(upgradeCheck(BLD[id])).not.toBe('');
});
