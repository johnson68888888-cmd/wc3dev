// @vitest-environment happy-dom
// Status rows: soldiers, the hero and buildings show only the effects that are on them now.
import { rngStream } from '@wc3dev/core';
import { beforeEach, expect, test } from 'vitest';
import { Q } from '../data/quality.ts';
import { SKILL } from '../data/skills.ts';
import { STATUS } from '../data/status.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { rollGear } from '../gear/gear.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { buildingStatus, soldierStatus } from './status-row.tsx';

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

test('the iron guard mending aura shows on buildings inside it only; the hero curses show while carried', () => {
  const { hero, altar, shop } = withHero('iron');
  expect(buildingStatus(altar).map((x) => x.k)).toEqual([]);
  G.hero.skills.mend = 1;
  hero.x = altar.x;
  hero.z = altar.z;
  expect(buildingStatus(altar).map((x) => x.k)).toContain('mend');
  const far = Math.hypot(shop.x - hero.x, shop.z - hero.z) > SKILL.mend.r + 2;
  if (far) expect(buildingStatus(shop).map((x) => x.k)).not.toContain('mend');
  expect(keys(hero)).not.toContain('thirst');
  G.hero.items[0] = { ...rollGear(Q.purple, 5, rngStream(3, 't')), curse: 'thirst' };
  expect(keys(hero)).toContain('thirst');
  expect(keys(hero)).not.toContain('bleed');
});

test('a kill streak shows on every soldier while it runs', () => {
  const r = uSpawn('ranger', 30, 30);
  expect(keys(r)).not.toContain('streak');
  G.streakTier = 0;
  G.streakT = 3;
  expect(keys(r)).toContain('streak');
});
