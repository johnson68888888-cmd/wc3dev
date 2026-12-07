// Animation modes shared by the soldier and zombie stores and the crowd shader that poses them (crowd-mat.ts).

/** Soldier.mode and Z.mode values; the crowd shader picks its pose by them. */
export const ANIM = { move: 0, attack: 1, die: 2, idle: 3 } as const;

/** View-only crowd modes of the hero's casts (hero-view.ts); the sim never sets them. */
export const HERO_ANIM = { pierce: 4, flare: 5, dawn: 6 } as const;
