// Public API of @wc3dev/figure: parametric humanoids for GPU-animated instanced crowds.
export type { HairOpts, HeadOpts, TorsoOpts } from './body.ts';
export type { BeltOpts, HatOpts, HatType, SkirtOpts } from './clothing.ts';
export { Figure, figureGeo } from './figure.ts';
export type { WeaponOpts, WeaponType } from './gear.ts';
export type { ArmOpts, HandOpts, LegOpts } from './limbs.ts';
export type { FigRagOpts, FigureOpts, Paint, Prims, Radius } from './prims.ts';
export { armPart, FIG_COL, FIG_PIV, JOINT, legPart, WEAPON_PART } from './rig.ts';
