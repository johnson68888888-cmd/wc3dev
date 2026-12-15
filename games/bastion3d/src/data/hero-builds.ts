// Armoured crowd proportions (packages/figure figureRig): Warcraft-style exaggeration for guardsmen.
import type { FigureBuild } from '@wc3dev/figure';

export const HERO_BUILDS = {
  /** 盾卫 armoured build: barrel chest, slab pauldrons, big gauntlets */
  iron: {
    torso: { breadth: 1.1, depth: 1.08 },
    arms: { girth: 1.12 },
    legs: { girth: 1.08 },
    hands: 1.22,
    feet: 1.1,
    pauldrons: 1.25,
    head: 1.04,
  },
} as const satisfies Record<string, FigureBuild>;
