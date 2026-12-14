// @vitest-environment happy-dom
// Soldier status row: positive hero and aura statuses render cleanly without deleted debuffs.
import { beforeEach, expect, test } from 'vitest';
import { SKILL } from '../data/skills.ts';
import { STATUS } from '../data/status.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { soldierStatus } from './status-row.tsx';

beforeEach(() => freshGame(true));

const keys = (s: ReturnType<typeof uSpawn>): string[] => soldierStatus(s).map((x) => x.k);

test('a fresh soldier has no negative debuffs and gains the hero aura when nearby', () => {
  const { hero } = withHero();
  const r = uSpawn('ranger', hero.x + 2, hero.z);
  expect(keys(r)).toEqual([]);
  G.hero.skills.aura = 1;
  expect(keys(r)).toEqual(['aura']);
});

test('a status names every source that applies it (slows share one factor; either aura skill speeds attacks)', () => {
  expect(STATUS.slow.from).toContain(SKILL.frostnova.name);
  expect(STATUS.aura.from).toContain(SKILL.bloodlust.name);
});
