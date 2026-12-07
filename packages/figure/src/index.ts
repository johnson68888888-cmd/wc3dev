// Public API of @wc3dev/figure: parametric humanoids for GPU-animated instanced crowds.
export type { BracerOpts, CapeOpts, PauldronOpts } from './armor.ts';
export type { HairOpts, HeadOpts, TorsoOpts } from './body.ts';
export type { BeltOpts, HatOpts, HatType, SkirtOpts } from './clothing.ts';
export { Crowd, type CrowdMember, type CrowdOpts } from './crowd.ts';
export { type CrowdAnim, crowdPosition, type PoseAngles, strideKnees } from './crowd-pose.ts';
export { type Figure, figureGeo } from './figure.ts';
export type { WeaponOpts, WeaponType } from './gear.ts';
export type { ArmOpts, HandOpts, LegOpts } from './limbs.ts';
export type { FigRagOpts, FigureOpts, Paint, Prims, Radius } from './prims.ts';
export { FIG_COL, FIG_PIV, WEAPON_PART } from './rig.ts';
