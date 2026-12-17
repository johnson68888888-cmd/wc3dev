// Two fixed endgame inventories per hero. Run BUILD_DUEL=1 for all eight complete seeded campaigns.
import { expect, test } from 'vitest';
import { type AffixKey, GEAR, type GearKey } from '../data/affixes.ts';
import { BOT, PLAYTEST } from '../data/autoplay.ts';
import type { Jewel } from '../data/forge.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { HEROES, type HeroKind } from '../data/hero.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { SETS, type SetKey } from '../data/sets.ts';
import type { SkillKey } from '../data/skills.ts';
import { affixValue } from '../gear/affix-roll.ts';
import { type Gear, gearSlot } from '../gear/gear.ts';
import { ensureHoles } from '../gear/gems.ts';
import { skillAffixValue } from '../gear/skill-gear.ts';
import { heroRefresh, heroUnit } from '../heroes/hero.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { botThink } from './autoplay.ts';

interface Build {
  hero: HeroKind;
  name: string;
  legs: LegendKey[];
  skill: SkillKey;
  gem: Jewel;
  focus: 'agi' | 'int' | 'str';
  second?: SkillKey;
  set?: SetKey;
}
const builds: Build[] = [
  { hero: 'watcher', name: '穿刺狙击', legs: ['split'], skill: 'pierce', gem: 'ruby', focus: 'agi' },
  { hero: 'watcher', name: '火雨控场', legs: ['ember'], skill: 'flare', gem: 'jade', focus: 'int' },
  { hero: 'iron', name: '震地控制', legs: ['rift'], skill: 'stomp', gem: 'ruby', focus: 'str' },
  { hero: 'iron', name: '不倒城墙', legs: ['bastion', 'resolve'], skill: 'bulwark', gem: 'sapphire', focus: 'str' },
  {
    hero: 'blademaster',
    name: '暴击刺杀',
    legs: ['mirror'],
    skill: 'windwalk',
    gem: 'jade',
    focus: 'agi',
    second: 'critstrike',
    set: 'wind',
  },
  {
    hero: 'blademaster',
    name: '风暴收割',
    legs: ['cyclone'],
    skill: 'bladestorm',
    gem: 'sapphire',
    focus: 'agi',
    second: 'bloodlust',
    set: 'wind',
  },
  {
    hero: 'lichking',
    name: '尸鬼大军',
    legs: ['marrow'],
    skill: 'raiseghoul',
    gem: 'jade',
    focus: 'int',
    set: 'winter',
  },
  {
    hero: 'lichking',
    name: '冰霜巨龙',
    legs: ['drake'],
    skill: 'frostwyrm',
    gem: 'sapphire',
    focus: 'int',
    set: 'winter',
  },
];
const base = { watcher: 'bow', iron: 'hammer', blademaster: 'longsword', lichking: 'greatsword' } as const;
function secondary(b: Build, main: AffixKey, i: number): AffixKey {
  const secondary: AffixKey[] = [
    b.skill === 'bladestorm' ? 'rate' : 'crit',
    main === 'armor' ? 'hp' : 'crit',
    'armor',
    'armor',
    main === 'spd' ? 'hp' : 'armor',
    'crit',
  ];
  return secondary[i];
}
function inventory(b: Build): Gear[] {
  const keys: GearKey[] = [
    base[b.hero],
    b.hero === 'watcher' ? 'quiver' : 'shield',
    'helm',
    'mail',
    'greaves',
    'amulet',
  ];
  const items = keys.map((base): Gear => ({ base, aff: [], lv: 10, q: 3 }));
  for (const leg of b.legs) {
    const g: Gear = { leg, base: LEGEND[leg].base, q: 4, lv: 10, aff: [] };
    items[gearSlot(g)] = g;
  }
  const set = b.set;
  if (set)
    SETS[set].pieces.forEach(({ base }, piece) => {
      const g: Gear = { base, set, piece, q: 3, lv: 10, aff: [] };
      items[gearSlot(g)] = g;
    });
  const skills = new Map([
    [0, b.skill],
    [5, b.second ?? b.skill],
  ]);
  items.forEach((g, i) => {
    const main = GEAR[g.base].main[0];

    const keys: AffixKey[] = [main, b.focus, secondary(b, main, i)];
    if (i === 0 && b.skill === 'bladestorm') keys[1] = 'recovery';
    const k = skills.get(i);
    if (k) g.sk = { k, t: 2, v: skillAffixValue(k, 2, 0.5) };
    const extra: AffixKey[] = ['main', 'rate', 'crit', 'dmg', 'evade', 'rate'];
    if (!k || g.leg) keys.push(extra[i]);
    g.aff = keys.map((k) => ({ k, t: 2, v: affixValue(k, 10, 2, 0.5) }));
    ensureHoles(g);
    if (i === 0 && g.holes) g.holes[0] = b.gem;
  });
  return items;
}
test('each direction equips six legal positions, a signature, a skill affix and its weapon jewel', () => {
  for (const b of builds) {
    const items = inventory(b);
    expect(items.map(gearSlot)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(HEROES[b.hero].skills).toContain(b.skill);
    expect(items[0].holes?.[0]).toBe(b.gem);
    expect(items[0].sk?.k).toBe(b.skill);
    for (const k of b.legs) expect(items.some((g) => g.leg === k)).toBe(true);
    for (const g of items) expect(new Set(g.aff.map((a) => a.k)).size).toBe(g.aff.length);
  }
});
function fight(b: Build) {
  newGame(DIFFICULTIES[1].v, 1, undefined, { ...DEFAULT_RULES, waves: 10 });
  const per = Math.round(BOT.think * SIM_HZ);
  let start = 0;
  let alive = true;
  let wear = false;
  while (!G.over && G.time < PLAYTEST.maxTime) {
    if (!wear && G.wave === 9 && G.nextWave - G.time <= 5 && G.hero.summoned) {
      G.hero.items.splice(0, 6, ...inventory(b));
      heroRefresh();
      wear = true;
    }
    if (G.step % per === 0) botThink(b.hero);
    simStep(1 / SIM_HZ);
    EV.clear();
    if (G.wave === 10) {
      if (!start) start = G.time;
      if (!heroUnit()) alive = false;
    }
  }
  return {
    hero: b.hero,
    name: b.name,
    wear,
    wave: G.wave,
    won: G.won,
    alive,
    standing: !!heroUnit(),
    seconds: Math.round((G.time - start) * 100) / 100,
  };
}
test.runIf(process.env.BUILD_DUEL === '1')(
  'eight normal tenth waves win within a quarter per pair',
  () => {
    const runs = builds.map((b) => {
      const row = fight(b);
      console.info('BUILD_RESULT', JSON.stringify(row));
      return row;
    });
    const alt = fight({ ...builds[4], name: '暴击刺杀 · 引雷剑替换', legs: ['tempest'] });
    console.info('ALTERNATE', JSON.stringify(alt));
    for (const r of [...runs, alt])
      expect(r).toMatchObject({ wear: true, wave: 10, won: true, alive: true, standing: true });
    for (let i = 0; i < 8; i += 2) {
      const a = runs[i].seconds;
      const b = runs[i + 1].seconds;
      expect(Math.max(a, b) / Math.min(a, b)).toBeLessThanOrEqual(1.25);
    }
  },
  600000,
);
