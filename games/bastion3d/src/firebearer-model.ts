// 纵火兵 (Firebearer) figure: the ranger body with a scorched leather apron, spare pots and a lit pot in hand.
import { type Figure, figureGeo, PART, SKIN, WEAPON_PART } from '@wc3dev/figure';
import type { Rgb } from '@wc3dev/procgeo';
import { rangerBody } from './soldier-models.ts';

const FB = {
  apron: [0.13, 0.08, 0.045],
  scorch: [0.03, 0.025, 0.022],
  clay: [0.45, 0.24, 0.13],
  wick: [0.32, 0.26, 0.15],
  flame: [1, 0.48, 0.08],
} as const satisfies Record<string, Rgb>;

/** Leather bib and skirt panel over the surcoat front, with soot burns. */
function apron(F: Figure): void {
  F.box(0.2, 0.26, 0.012, [0, 1.24, 0.088], PART.torso, FB.apron, [0.08, 0, 0], SKIN.leather);
  F.box(0.27, 0.44, 0.014, [0, 0.86, 0.15], PART.torso, FB.apron, [-0.15, 0, 0], SKIN.leather);
  F.fine(() => {
    F.B([0.035, 0.04, 0.006], [0.06, 0.78, 0.17], PART.torso, FB.scorch, SKIN.leather, 0.3, [6, 5]);
    F.B([0.028, 0.03, 0.006], [-0.07, 0.95, 0.156], PART.torso, FB.scorch, SKIN.leather, 0.3, [6, 5]);
    F.B([0.022, 0.026, 0.006], [0.03, 1.2, 0.096], PART.torso, FB.scorch, SKIN.leather, 0.3, [6, 5]);
  });
}

/** Clay pot held at the right hand grip, its neck and burning wick along -y (the aim direction). */
function pot(F: Figure): void {
  const g = F.J.hand(-1);
  F.B([0.07, 0.075, 0.07], [g[0], g[1] - 0.1, g[2]], WEAPON_PART, FB.clay, SKIN.cloth, 0.06, [10, 8]);
  F.T(
    [
      [g[0], g[1] - 0.16, g[2]],
      [g[0], g[1] - 0.2, g[2]],
    ],
    0.026,
    WEAPON_PART,
    FB.clay,
  );
  F.B([0.02, 0.028, 0.02], [g[0], g[1] - 0.215, g[2]], WEAPON_PART, FB.wick, SKIN.cloth, 0.2, [6, 5]);
  F.B([0.03, 0.055, 0.03], [g[0], g[1] - 0.26, g[2]], WEAPON_PART, FB.flame, SKIN.glow, 0.25, [7, 5]);
}

const firebearerB = (F: Figure): void => {
  rangerBody(F);
  apron(F);
  F.fine(() => {
    F.B([0.045, 0.05, 0.045], [0.18, 0.9, 0.03], PART.torso, FB.clay, SKIN.cloth, 0.06, [8, 6]);
    F.B([0.04, 0.045, 0.04], [-0.17, 0.9, 0.05], PART.torso, FB.clay, SKIN.cloth, 0.06, [8, 6]);
  });
  pot(F);
};

export const firebearerGeo = figureGeo(firebearerB);
/** LOD 2 shadow proxy. */
export const firebearerLo = figureGeo(firebearerB, { lod: 2 });
