// Frost-oath knight (霜誓骑士, hero slot `lichking`): undead knight in bevelled plate from the figure armour kit —
// horned great helm with glowing visor, layered chevron chestPlate, spiked layered pauldrons, skull belt, thighLames
// and a tattered tabard, runed greaves, a long ragged cape and a runic greatsword in the right hand.
import { type Figure, figureGeo, figureRig, armorKit as K } from '@wc3dev/figure';
import { HERO_BUILDS } from './data/hero-builds.ts';
import { HSKIN, KNIGHT_LOOK as L } from './hero-look.ts';

/** Rest-space greatsword tip offset below the right hand grip (m), measured by pose tests. */
export const LICH_GEAR = { tipDrop: 1.24, tipFwd: 0.0 } as const;

const MAIL = [0.05, 0.058, 0.07] as const;

/** Dark mail and padding under the plate: torso, hips, neck, arms and legs. */
function underlayer(F: Figure): void {
  F.torso({ col: MAIL, skin: HSKIN.metal, w: 0.215, h: 0.3, d: 0.145, chest: 0.235, lump: 0.006 });
  F.hips({ col: L.cloth });
  F.neck({ col: L.dark });
  for (const s of [1, -1]) {
    F.arm(s, { col: MAIL, skin: L.dark, glove: L.leather, gloveSkin: HSKIN.leather });
    F.leg(s, { col: MAIL, skin: L.dark, boot: L.dark, bootH: 0.08, bootSkin: HSKIN.metal });
  }
}

function torsoPlate(F: Figure): void {
  K.chestPlate(F, L, { w: 0.205, d: 0.16, top: 1.47, waist: 1.1, lames: 2 });
  K.neckGuard(F, L, 1.44, 0.092);
  K.skullBelt(F, L, 0.98, 0.2, 0.152);
  K.thighLames(F, L, 0.95, 3);
  K.tabard(F, L, 0.95, 0.36, 0.13, 0.17);
  F.cape({ col: L.cloth, lining: L.dark, h: 1.3, r0: 0.19, r1: 0.44, open: 3.5, jag: 0.16, foldAmp: 0.05 });
}

function limbPlate(F: Figure): void {
  for (const s of [1, -1]) {
    K.spikedPauldron(F, L, s, { r: 0.13, lames: 3, spikes: 3, spikeLen: 0.15 });
    K.rerebrace(F, L, s);
    K.vambrace(F, L, s);
    K.cuisse(F, L, s);
    K.kneeCop(F, L, s);
    K.greave(F, L, s);
    K.sabaton(F, L, s);
  }
}

const knightB = (F: Figure): void => {
  underlayer(F);
  torsoPlate(F);
  limbPlate(F);
  K.greatHelm(F, L, { horns: 1 });
  K.greatsword(F, L, { len: 1.14, w: 0.058, guard: 0.19 });
};

/** Knight proportions (data/hero-builds.ts): posing pivots `.piv`, rest map `.map` for gear anchors. */
export const LICH_RIG = figureRig(HERO_BUILDS.lich);
export const lichGeo = figureGeo(knightB, { blend: true, ao: true, rig: LICH_RIG });
export const lichLo = figureGeo(knightB, { lod: 2, blend: true, rig: LICH_RIG });
