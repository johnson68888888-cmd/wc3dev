// Socket placement, skill routing, stat effects, refund and persistence.
import { expect, test } from 'vitest';
import { JEWELS } from '../data/forge.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { type Gear, gearStats } from './gear.ts';
import { ensureHoles, weaponBonus } from './gems.ts';
import { socketCount } from './jewels.ts';

const sample = (base: Gear['base'], q = 4): Gear => ({ base, q, lv: 8, aff: [] });

test('holes depend only on quality and slot', () => {
  for (const base of ['bow', 'mail', 'ring', 'helm', 'shield', 'boots'] as const) {
    const large = base === 'bow' || base === 'mail';
    expect(socketCount(sample(base, 2))).toBe(0);
    expect(socketCount(sample(base, 3))).toBe(large ? 1 : 0);
    expect(socketCount(sample(base, 4))).toBe(large ? 2 : 1);
  }
});
const cases = [
  ['watcher', 'pierce', 'flare', 'dawn'],
  ['iron', 'stomp', 'bulwark', 'unbowed'],
  ['blademaster', 'dash', 'windwalk', 'bladestorm'],
  ['lichking', 'frostnova', 'raiseghoul', 'frostwyrm'],
] as const;
for (const [kind, ...skills] of cases)
  test(`${kind} weapon channels affect only the intended skills`, () => {
    withHero();
    G.hero.kind = kind;
    const g = sample('bow');
    G.hero.items[0] = g;
    for (const [i, row] of JEWELS.entries()) {
      for (const [t, key] of row.entries()) {
        g.holes = [key, null];
        for (const [s, skill] of skills.entries())
          expect(weaponBonus(skill)).toBe(s === i ? (i === 2 ? [0.08, 0.15, 0.25] : [0.1, 0.2, 0.35])[t] : 0);
      }
    }
  });

test('direct socket selection checks stock, saves, and returns a jewel free of charge', () => {
  withHero();
  G.hero.items[0] = sample('bow');
  const fit = { t: 'socket', slot: 0, hole: 1, jewel: 'jadeFine' } as const;
  expect(command(fit)).toBe('noStone');
  G.mats.jadeFine = 1;
  expect(command({ ...fit, hole: 2 })).toBe('noSocket');
  expect(command(fit)).toBe('');
  expect(G.mats.jadeFine).toBe(0);
  const hash = stateHash();
  const save = saveGame();
  expect(command({ ...fit, jewel: null })).toBe('');
  expect(G.mats.jadeFine).toBe(1);
  expect(stateHash()).not.toBe(hash);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  expect(weaponBonus('flare')).toBe(0.35);
});
test('armor and trinket jewel stats depend on socket location', () => {
  const mail = sample('mail');
  ensureHoles(mail);
  expect(mail.holes).toEqual([null, null]);
  mail.holes = ['ruby', 'sapphireFine'];
  expect(gearStats(mail)).toMatchObject({ str: 6, int: 10 });
  const ring = sample('ring');
  ring.holes = ['rubyFine'];
  expect(gearStats(ring).hp).toBe(280);
  ring.holes = ['sapphire'];
  expect(gearStats(ring).crit).toBe(0.04);
});
