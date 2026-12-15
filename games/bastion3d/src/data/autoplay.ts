// Scripted balance player (autoplay.ts): build plan, rings, reserves, hero habits. Not part of the game.

import type { BuildingKey } from './buildings.ts';
import type { HeroKind } from './hero.ts';
import type { SkillKey } from './skills.ts';

/** Build plan in order: [building, how many in total], or ['upgrade', 0] to upgrade every weapon building first. */
export const BOT_PLAN: readonly (readonly [BuildingKey | 'upgrade', number])[] = [
  ['house', 2],
  ['saw', 2],
  ['tower', 2],
  ['barracks', 1],
  ['house', 3],
  ['altar', 1],
  ['saw', 3],
  ['tower', 4],
  ['house', 5],
  ['tower', 6],
  ['ballista', 1],
  ['upgrade', 0],
  ['house', 7],
  ['barracks', 2],
  ['saw', 4],
  ['tower', 9],
  ['ballista', 3],
  ['upgrade', 0],
  ['house', 9],
  ['tower', 12],
  ['ballista', 5],
  ['upgrade', 0],
  ['tower', 16],
  ['ballista', 7],
  ['upgrade', 0],
  ['tower', 22],
  ['ballista', 9],
  ['upgrade', 0],
];

export const BOT = {
  /** s of sim time between decisions */
  think: 1,
  style: { watcher: 'balanced', iron: 'turtle', blademaster: 'army', lichking: 'army' },
  /** rings (m from the camp centre) per building kind */
  ring: {
    default: [6, 16],
    saw: [7, 22],
    tower: [8, 18],
    ballista: [6, 14],
  } as Partial<Record<BuildingKey | 'default', readonly [number, number]>> & { default: readonly [number, number] },
  /** a new tower prefers spots at least this far from the others, m */
  towerSpacing: 6,
  queue: 2,
  /** rangers before snipers join the mix */
  snipersAfter: 8,
  /** below this many soldiers, training goes before the build plan */
  armyMin: 8,
  woodKeep: 40,
  repairBelow: 0.6,
  /** skills learnt in this order, per hero kind (ultimates learn themselves) */
  learn: {
    watcher: ['pierce', 'flare', 'aura', 'instinct'],
    iron: ['stomp', 'bulwark', 'cleave', 'mend'],
    blademaster: ['dash', 'windwalk', 'critstrike', 'bloodlust'],
    lichking: ['frostnova', 'raiseghoul', 'frostmourne', 'deathaura'],
  } as Record<HeroKind, readonly SkillKey[]>,
  /** zombies near the hero before it casts pierce / flare or stomp / shield wall, and dawn / unbowed */
  castMin: 4,
  dawnMin: 12,
  /** the iron guard also goes unbowed below this hp fraction */
  unbowedHp: 0.4,
  /** soldiers and hero fight zombies within guardR m of the camp centre; the army stops at armyLean of the way */
  guardR: 26,
  armyLean: 0.6,
  armyHome: 6,
  heroHome: 5,
  /** the army is re-ordered only when its goal moves this far, m */
  reorder: 4,
} as const;

/** Balance runs (playtest.ts): "inner" counts zombies within this many m of the camp centre; a game stops at
 *  maxTime s. */
export const PLAYTEST = { inner: 12, maxTime: 2400 } as const;
