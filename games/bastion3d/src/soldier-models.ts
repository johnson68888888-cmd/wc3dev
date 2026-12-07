// Soldier figures (ranger, sniper) and the hero: shared faction look, built with @wc3dev/figure.
import { FIG_COL, type Figure, figureGeo } from '@wc3dev/figure';
import type { Rgb } from '@wc3dev/procgeo';

// soldiers: shared faction look = red scarf, brass, leather gloves and tall boots
const SK: Record<string, Rgb> = {
  navy: [0.06, 0.09, 0.18],
  trim: [0.32, 0.22, 0.07],
  pants: [0.13, 0.11, 0.085],
  scarf: [0.42, 0.05, 0.03],
  coat: [0.17, 0.12, 0.065],
  hat: [0.07, 0.05, 0.035],
  roll: [0.2, 0.18, 0.12],
  hair: [0.08, 0.05, 0.03],
  hairFair: [0.2, 0.13, 0.06],
  cloak: [0.3, 0.04, 0.03],
  plate: [0.36, 0.37, 0.4],
};
const rangerB = (F: Figure): void => {
  const C = FIG_COL;
  const sk = C.skin;
  F.torso({ col: SK.navy, w: 0.19, h: 0.27, d: 0.125 });
  F.skirt({ col: SK.navy, y0: 1.0, h: 0.28, r0: 0.18, r1: 0.23, open: 0.55, jag: 0.015, seed: 2 });
  F.hips({ col: SK.pants });
  F.belt({});
  F.strap({ sx: 1 });
  F.fine(() => {
    F.pouch({ p: [0.12, 0.97, 0.13] });
    F.pouch({ p: [-0.17, 0.97, 0.07] });
  });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf });
  F.head({ col: sk, brow: SK.hair });
  F.hair({ col: SK.hair });
  F.hat('kettle', { col: C.steel, col2: C.brass });
  F.quiver({});
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.navy, skin: sk, glove: C.leather, cuff: SK.trim });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.27, cuff: SK.trim });
  }
  F.weapon('crossbow');
};
const sniperB = (F: Figure): void => {
  const C = FIG_COL;
  const sk = C.skin;
  F.torso({ col: SK.coat, w: 0.195, h: 0.27, d: 0.13 });
  F.skirt({ col: SK.coat, y0: 1.02, h: 0.5, r0: 0.19, r1: 0.26, open: 0.7, jag: 0.03, seed: 4 });
  F.hips({ col: SK.pants });
  F.belt({});
  F.strap({ sx: -1, col: C.leather });
  F.collar({ col: SK.coat, y: 1.46 });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf });
  F.head({ col: sk, brow: SK.hairFair });
  F.hair({ col: SK.hairFair });
  F.hat('brim', { col: SK.hat, col2: SK.scarf });
  F.pack({ roll: SK.roll });
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.coat, skin: sk, glove: C.leather });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.3 });
  }
  F.weapon('rifle');
};
/** The hero (守夜人): hooded crimson cloak to the boots over steel and brass, a crossbow like the rangers'. */
const heroB = (F: Figure): void => {
  const C = FIG_COL;
  const sk = C.skin;
  F.torso({ col: SK.plate, w: 0.21, h: 0.28, d: 0.14, chest: 0.2 });
  F.skirt({ col: SK.cloak, y0: 1.32, h: 1.1, r0: 0.22, r1: 0.34, open: 0.9, jag: 0.03, seed: 7 });
  F.hips({ col: SK.pants });
  F.belt({ col: C.brass });
  F.strap({ sx: 1, col: C.brass });
  F.collar({ col: SK.cloak, y: 1.47 });
  F.neck({ col: sk });
  F.head({ col: sk, brow: SK.hair });
  F.hat('hood', { col: SK.cloak });
  F.quiver({});
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.plate, skin: sk, glove: C.steel, cuff: C.brass });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.steel, bootH: 0.32, cuff: C.brass });
  }
  F.weapon('crossbow');
};
export const rangerGeo = figureGeo(rangerB);
export const heroGeo = figureGeo(heroB);
export const sniperGeo = figureGeo(sniperB);
