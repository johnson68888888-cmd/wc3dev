// Animation modes shared by the soldier and zombie stores and the crowd shader that poses them (crowd-mat.ts).

/** Soldier.mode and Z.mode values; the crowd shader picks its pose by them. */
export const ANIM = { move: 0, attack: 1, die: 2, idle: 3 } as const;

/** View-only crowd modes of the heroes' casts (hero-view.ts; 守夜人 4-6, 铸铁守卫 7-9, 烈刃剑圣 10-12, 霜誓骑士 13-15). */
export const HERO_ANIM = {
  pierce: 4,
  flare: 5,
  dawn: 6,
  stomp: 7,
  bulwark: 8,
  unbowed: 9,
  windwalk: 10,
  dash: 11,
  bladestorm: 12,
  frostnova: 13,
  raiseghoul: 14,
  frostwyrm: 15,
  /** any hero: the weapon awakens */
  awaken: 16,
} as const;
