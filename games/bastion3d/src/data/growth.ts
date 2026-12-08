// Growth gear: plain when it drops, it grows with the hero's kills this game and awakens at the top. Balance changes
// go here.

/** 嗜血之刃: a bow of quality `q`; every `per` hero kills while carried add 1 attack, up to `cap`; at the cap it
 *  awakens: the hero's shots heal it by `steal` × their damage. */
export const BLOODBLADE = { name: '嗜血之刃', base: 'bow', q: 2, per: 100, cap: 15, steal: 0.05 } as const;

/** 噬魂匣: a trinket of quality `q`; at an altar it devours other gear, inheriting one of its affixes at `share`
 *  [quality] of the value, up to `max`; the last one awakens it: its strongest inherited affix × `lockMul`. */
export const SOULBOX = {
  name: '噬魂匣',
  base: 'amulet',
  q: 2,
  max: 4,
  share: [0.3, 0.5, 0.7, 1, 1],
  lockMul: 1.5,
} as const;

export const GROWTH = {
  /** odds that a drop below purple of these sources is a growth item instead, the blade or the box alike (one draw
   *  for them, a second picks which) */
  drop: { chief: 0.1, midBoss: 0.15 },
  /** growth items the hero can carry at once */
  carry: 2,
} as const;
