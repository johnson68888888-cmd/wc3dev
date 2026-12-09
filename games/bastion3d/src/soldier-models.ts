// Soldier figures (ranger, sniper; rangerBody is shared): detailed procedural armour and clothing, plus LOD 2
// shadow proxies.
import { FIG_COL, type Figure, figureGeo, PART, SKIN } from '@wc3dev/figure';
import type { Rgb } from '@wc3dev/procgeo';

/** Shared faction look: crimson scarf/cloak, burnished brass/gold, dark leather and real PBR steel. */
const SK = {
  navy: [0.05, 0.085, 0.18],
  navyDark: [0.032, 0.052, 0.11],
  trim: [0.46, 0.32, 0.09],
  pants: [0.11, 0.1, 0.085],
  scarf: [0.46, 0.045, 0.028],
  coat: [0.15, 0.1, 0.056],
  coatDark: [0.07, 0.048, 0.028],
  hat: [0.058, 0.04, 0.026],
  roll: [0.22, 0.19, 0.13],
  hair: [0.07, 0.045, 0.028],
  hairFair: [0.2, 0.13, 0.06],
  stubble: [0.36, 0.26, 0.2],
  plate: [0.3, 0.32, 0.36],
  steelDark: [0.18, 0.2, 0.23],
} as const satisfies Record<string, Rgb>;

/** 游侠 (Ranger) body: steel kettle helmet, crimson scarf, navy surcoat over steel breastplate, pauldrons; no gear
 *  (the firebearer wears it too). */
export const rangerBody = (F: Figure): void => {
  const C = FIG_COL;
  const sk = C.skin;
  F.torso({ col: SK.navy, w: 0.182, h: 0.26, d: 0.112 });
  F.cuirass({ col: SK.steelDark, trim: SK.trim, w: 0.212, h: 0.258, d: 0.142 });
  F.coat({ col: SK.navy, trim: SK.trim, y0: 1.02, h: 0.32, r0: 0.175, r1: 0.25, open: 0.72, seed: 2 });
  F.hips({ col: SK.pants });
  F.belt({ col: C.leather, buckle: SK.trim });
  F.tassets({ col: SK.navyDark, trim: SK.trim, skin: SKIN.leather, h: 0.18 });
  F.strap({ sx: 1, col: C.leather });
  F.fine(() => {
    F.pouch({ p: [0.155, 0.96, 0.08], stud: SK.trim });
    F.pouch({ p: [-0.155, 0.96, 0.07], stud: SK.trim });
  });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf, y: 1.48 });
  F.head({ col: sk, brow: SK.hair, stubble: SK.stubble, moustache: SK.hair });
  F.hair({ col: SK.hair, style: 'short' });
  F.hat('kettle', { col: SK.plate, col2: SK.trim });
  F.pauldron(1, { col: SK.plate, trim: SK.trim, skin: SKIN.metal, lames: 2 });
  F.pauldron(-1, { col: SK.plate, trim: SK.trim, skin: SKIN.metal, lames: 2, s: 0.9 });
  for (const s of [1, -1]) {
    F.arm(s, {
      col: SK.navy,
      skin: sk,
      glove: C.leather,
      bracer: C.leather,
      elbowPad: SK.steelDark,
      cuff: SK.trim,
      grip: true,
    });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.29, cuff: SK.trim, kneePad: SK.steelDark });
  }
};

/** 游侠 (Ranger): the body with a quiver and a crossbow. */
const rangerB = (F: Figure): void => {
  rangerBody(F);
  F.quiver({ trim: SK.trim });
  F.weapon('crossbow', { metal: SK.plate, brass: SK.trim });
};

/** 狙击手 (Sniper): wide-brimmed slouch hat, flared duster coat, ammo bandolier, field pack, scoped marksman rifle. */
const sniperB = (F: Figure): void => {
  const C = FIG_COL;
  const sk = C.skin;
  F.torso({ col: SK.coat, w: 0.18, h: 0.26, d: 0.112 });
  F.cuirass({ col: SK.coatDark, trim: SK.trim, skin: SKIN.leather, w: 0.208, h: 0.255, d: 0.14 });
  F.coat({ col: SK.coat, trim: SK.coatDark, y0: 1.03, h: 0.56, r0: 0.182, r1: 0.31, open: 1.08, seed: 4 });
  F.hips({ col: SK.pants });
  F.belt({ col: C.leather, buckle: SK.trim });
  F.strap({ sx: -1, col: C.leather, ammo: SK.trim });
  F.fine(() => F.pouch({ p: [0.155, 0.96, 0.08], col: SK.coatDark, stud: SK.trim }));
  // sleek matte-cloth trenchcoat storm-capelet draped over shoulders
  F.rag(
    0.17,
    0.275,
    0.165,
    [0, 1.485, 0],
    PART.torso,
    SK.coatDark,
    { open: 1.25, sz: 0.78, seg: 16, rows: 3 },
    SKIN.cloth,
  );
  F.collar({ col: SK.coat, y: 1.485 });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf, y: 1.48 });
  F.head({ col: sk, brow: SK.hairFair, beard: SK.hairFair, moustache: SK.hairFair });
  F.hair({ col: SK.hairFair, style: 'short' });
  F.hat('brim', { col: SK.hat, col2: SK.scarf });
  F.pack({ col: SK.coatDark, roll: SK.roll, trim: SK.trim });
  for (const s of [1, -1]) {
    F.arm(s, {
      col: SK.coat,
      skin: sk,
      glove: C.leather,
      bracer: SK.coatDark,
      elbowPad: SK.coatDark,
      padSkin: SKIN.leather,
      grip: true,
    });
    F.leg(s, {
      col: SK.pants,
      skin: sk,
      boot: C.leather,
      bootH: 0.31,
      cuff: SK.coatDark,
      kneePad: SK.coatDark,
      padSkin: SKIN.leather,
    });
  }
  F.weapon('rifle', { wood: C.wood, metal: SK.plate, brass: SK.trim });
};

export const rangerGeo = figureGeo(rangerB);
export const sniperGeo = figureGeo(sniperB);
/** Cheap LOD 2 shadow proxies (cast accurate shadows without paying the close-up triangle count). */
export const rangerLo = figureGeo(rangerB, { lod: 2 });
export const sniperLo = figureGeo(sniperB, { lod: 2 });
