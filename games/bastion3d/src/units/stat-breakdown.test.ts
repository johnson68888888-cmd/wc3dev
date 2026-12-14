// Stat breakdowns (what the selection panel shows) agree with the sim: each one's parts add up from its base to its
// final value, the final value is what the sim's shot roll and modifiers use, and shown regen matches measured healing.
import { expect, test } from 'vitest';
import {
  bldArrowsBreakdown,
  bldAtkBreakdown,
  bldRangeBreakdown,
  bldRegenBreakdown,
  bldSplashBreakdown,
  bldTakeBreakdown,
} from '../buildings/bld-breakdown.ts';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { BOON_KEYS, BOONS } from '../data/boons.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { findSpot, runSim, withHero } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { rollShot } from './combat-stats.ts';
import {
  armorBreakdown,
  atkBreakdown,
  critBreakdown,
  rangeBreakdown,
  rateBreakdown,
  regenBreakdown,
  type StatBreakdown,
  sightBreakdown,
  spdBreakdown,
} from './stat-breakdown.ts';
import { type Soldier, soldierArmor, uSpawn } from './units.ts';

/** base plus every part's share comes to the final value. */
function addsUp(b: StatBreakdown): void {
  expect(b.parts.reduce((v, p) => v + p.delta, b.base)).toBeCloseTo(b.final, 6);
}

/** Every modifier on: all skills, decrees and techs maxed, both rune buffs, night. */
function everything(): void {
  G.hero.xp = 1e6;
  runSim(0.2);
  for (const k of Object.keys(G.hero.skills) as SkillKey[]) G.hero.skills[k] = SKILL[k].learnAt.length;
  for (const k of BOON_KEYS) if (k !== 'reinforce' && k !== 'xpRush') G.boons[k] = BOONS[k].max;
  G.tech.weapon = 3;
  G.tech.armor = 3;
  G.tech.fort = 3;
  G.buffs.haste = G.buffs.hasteFull = 60;
  G.buffs.dmg2x = G.buffs.dmg2xFull = 60;
  G.night = true;
}

const soldierParts = (s: Soldier): StatBreakdown[] => [
  atkBreakdown(s),
  rateBreakdown(s),
  rangeBreakdown(s),
  critBreakdown(s),
  armorBreakdown(s),
  spdBreakdown(s),
  regenBreakdown(s),
  sightBreakdown(s),
];

const bldParts = (b: Building): StatBreakdown[] => [
  bldAtkBreakdown(b),
  bldRangeBreakdown(b),
  bldSplashBreakdown(b),
  bldArrowsBreakdown(b),
  bldTakeBreakdown(b),
  bldRegenBreakdown(b),
];

for (const unit of ['hero', 'iron', 'blademaster', 'lichking'] as const) {
  test(`${unit}: every breakdown adds up with all modifiers off and on`, () => {
    const { hero } = withHero(unit);
    const ranger = uSpawn('ranger', hero.x + 2, hero.z);
    const tower = placeBuilding('tower', ...findSpot('tower'), true);
    const ballista = placeBuilding('ballista', ...findSpot('ballista'), true);
    for (const s of [hero, ranger]) for (const b of soldierParts(s)) addsUp(b);
    for (const b of [tower, ballista]) for (const x of bldParts(b)) addsUp(x);
    everything();
    ranger.kills = 30;
    tower.garN = 2;
    for (const s of [hero, ranger]) for (const b of soldierParts(s)) addsUp(b);
    for (const b of [tower, ballista]) for (const x of bldParts(b)) addsUp(x);
  });
}

test('the shown attack and armor are the ones the sim uses', () => {
  const { hero } = withHero();
  const ranger = uSpawn('ranger', hero.x + 2, hero.z);
  everything();
  expect(rollShot(ranger).dmg).toBe(atkBreakdown(ranger).final);
  expect(atkBreakdown(ranger).final).toBeGreaterThan(ranger.def.dmg);
  expect(armorBreakdown(hero).final).toBe(soldierArmor(hero));
});

test('the shown regen is the healing a soldier gets in the Death Aura', () => {
  const { hero } = withHero('lichking');
  G.hero.skills.deathaura = SKILL.deathaura.learnAt.length;
  const ranger = uSpawn('ranger', hero.x + 1.5, hero.z);
  runSim(0.1);
  ranger.hp = ranger.def.hp / 2;
  const shown = regenBreakdown(ranger).final;
  expect(regenBreakdown(ranger).parts.some((p) => p.label === SKILL.deathaura.name)).toBe(true);
  const hp = ranger.hp;
  runSim(1);
  expect(ranger.hp - hp).toBeCloseTo(shown, 1);
});

test('the shown regen is the healing a fortified tower gets from the fortress decree', () => {
  withHero();
  const tower = placeBuilding('tower', ...findSpot('tower'), true);
  G.boons.fortress = 1;
  tower.hp = tower.mhp / 2;
  const shown = bldRegenBreakdown(tower).final;
  expect(shown).toBeGreaterThan(0);
  const hp = tower.hp;
  runSim(1);
  expect(tower.hp - hp).toBeCloseTo(shown, 1);
});
