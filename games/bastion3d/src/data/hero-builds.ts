// Hero proportions (packages/figure figureRig): Warcraft-style exaggeration per character, relative to the standard
// figure. Limb lengths move joints; hands / pauldrons / head / weapon grow about their grip / shoulder / neck.
import type { FigureBuild } from '@wc3dev/figure';

export const HERO_BUILDS = {
  /** 守夜人: two-handed arbalest, so arms and shoulders stay standard; heavier hands and head read at RTS range */
  watchman: { head: 1.05, hands: 1.15, feet: 1.08 },
  /** 铸铁守卫 (and the guardsmen sharing its material): barrel chest, slab pauldrons, big gauntlets */
  iron: {
    torso: { breadth: 1.1, depth: 1.08 },
    arms: { girth: 1.12 },
    legs: { girth: 1.08 },
    hands: 1.22,
    feet: 1.1,
    pauldrons: 1.25,
    head: 1.04,
  },
  /** 烈刃剑圣: lean but broad-shouldered swordsman, long arms, oversized blade */
  blade: { torso: { breadth: 1.08 }, arms: { len: 1.05, girth: 1.06 }, hands: 1.18, pauldrons: 1.15, weapon: 1.1 },
  /** 霜誓骑士: towering armoured chest, huge pauldrons and gauntlets, heavy crown, the runeblade a size up */
  lich: {
    torso: { len: 1.06, breadth: 1.14, depth: 1.1 },
    arms: { girth: 1.12 },
    legs: { len: 1.03, girth: 1.1 },
    hands: 1.28,
    feet: 1.12,
    pauldrons: 1.12,
    head: 1.1,
    weapon: 1.14,
  },
  /** 食尸鬼: hunched, narrow chest, long ape arms with big claws, short bowed legs, head pushed forward */
  ghoul: {
    torso: { breadth: 0.9, depth: 0.95, hunch: 0.16 },
    lift: 0.2,
    arms: { len: 1.2, girth: 0.92 },
    legs: { len: 0.9, girth: 0.95 },
    hands: 1.4,
    feet: 1.15,
    head: 1.06,
  },
} as const satisfies Record<string, FigureBuild>;
