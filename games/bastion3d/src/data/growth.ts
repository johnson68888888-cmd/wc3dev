// Growth gear: plain when it drops, it grows with the hero's kills this game and awakens at the top. Balance changes
// go here.

/** 嗜血之刃: a bow of quality `q`; every `per` hero kills while carried add 1 attack, up to `cap`; at the cap it
 *  awakens: the hero's shots heal it by `steal` × their damage. */
export const BLOODBLADE = { name: '嗜血之刃', base: 'bow', q: 2, per: 100, cap: 15, steal: 0.05 } as const;

export const GROWTH = {
  /** odds that a drop below purple of these sources is the growth weapon instead (one draw for them) */
  drop: { chief: 0.1, midBoss: 0.15 },
  /** growth items the hero can carry at once */
  carry: 2,
} as const;
