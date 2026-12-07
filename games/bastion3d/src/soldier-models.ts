// Soldier figures (ranger, sniper) and the hero (守夜人): detailed procedural armor/clothing + LOD 1 shadow proxies.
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
  cloak: [0.34, 0.032, 0.026],
  plate: [0.3, 0.32, 0.36],
  steelDark: [0.18, 0.2, 0.23],
  under: [0.065, 0.068, 0.08],
  gold: [0.54, 0.38, 0.11],
  ebony: [0.08, 0.048, 0.026],
  dawn: [1.0, 0.72, 0.28],
} as const satisfies Record<string, Rgb>;

/** 游侠 (Ranger): steel kettle helmet, crimson scarf, navy surcoat over steel breastplate, pauldrons, crossbow. */
const rangerB = (F: Figure): void => {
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
  F.head({ col: sk, brow: SK.hair });
  F.hair({ col: SK.hair, style: 'short' });
  F.hat('kettle', { col: SK.plate, col2: SK.trim });
  F.quiver({ trim: SK.trim });
  F.pauldron(1, { col: SK.plate, trim: SK.trim, s: 1.0 });
  F.pauldron(-1, { col: SK.plate, trim: SK.trim, s: 0.9 });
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
  F.head({ col: sk, brow: SK.hairFair, beard: SK.hairFair });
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

/** 守夜人 (Hero): pointed crimson cowl, gold-trimmed cape, winged pauldrons, glowing dawn crest, war-crossbow. */
const heroB = (F: Figure): void => {
  const C = FIG_COL;
  const sk = C.skin;
  F.torso({ col: SK.under, w: 0.195, h: 0.265, d: 0.12, chest: 0.15 });
  F.cuirass({ col: SK.plate, trim: SK.gold, emblem: SK.dawn, emblemGlow: true, w: 0.228, h: 0.272, d: 0.152 });
  F.cape({ col: SK.cloak, trim: SK.gold, clasp: SK.gold, h: 1.26, w0: 0.24, w1: 0.44, sweep: 0.16 });
  F.hips({ col: SK.under });
  F.belt({ col: C.leather, buckle: SK.gold });
  F.tassets({ col: SK.plate, trim: SK.gold, skin: SKIN.metal, h: 0.24 });
  F.strap({ sx: 1, col: C.leather, ammo: SK.gold });
  F.neck({ col: sk });
  F.head({ col: sk, brow: SK.hair, beard: SK.hair });
  F.hair({ col: SK.hair, style: 'short' });
  F.hat('hood', { col: SK.cloak, col2: SK.gold });
  F.quiver({ col: SK.ebony, fl: SK.dawn, trim: SK.gold, hip: true });
  for (const s of [1, -1]) {
    F.pauldron(s, { col: SK.plate, trim: SK.gold, s: 1.14, winged: true });
    F.arm(s, {
      col: SK.under,
      skin: sk,
      glove: SK.plate,
      gloveSkin: SKIN.metal,
      bracer: SK.plate,
      bracerSkin: SKIN.metal,
      elbowPad: SK.plate,
      padSkin: SKIN.metal,
      cuff: SK.gold,
      grip: true,
    });
    F.leg(s, {
      col: SK.under,
      skin: sk,
      boot: SK.plate,
      bootSkin: SKIN.metal,
      bootH: 0.34,
      cuff: SK.gold,
      kneePad: SK.gold,
      padSkin: SKIN.metal,
    });
  }
  F.weapon('crossbow', { wood: SK.ebony, metal: SK.plate, brass: SK.gold, ornate: true, glow: SK.dawn });
};

export const rangerGeo = figureGeo(rangerB);
export const sniperGeo = figureGeo(sniperB);
export const heroGeo = figureGeo(heroB);
/** Cheap LOD 2 shadow proxies (cast accurate shadows without paying the close-up triangle count). */
export const rangerLo = figureGeo(rangerB, { lod: 2 });
export const sniperLo = figureGeo(sniperB, { lod: 2 });
export const heroLo = figureGeo(heroB, { lod: 2 });
