// Public API of @wc3dev/figure: parametric humanoids for GPU-animated instanced crowds.
export type { AoOpts } from './ao.ts';
export type { BracerOpts, CapeOpts, PauldronOpts } from './armor.ts';
export type { HairOpts, HeadOpts, TorsoOpts } from './body.ts';
export type { CoatOpts, CuirassOpts, TassetsOpts } from './body-armor.ts';
export { type BoneScale, type FigureBuild, type FigureRig, figureRig } from './build.ts';
export type { BeltOpts, HatOpts, HatType, SkirtOpts } from './clothing.ts';
export { Crowd, type CrowdMember, type CrowdOpts } from './crowd.ts';
export { type CrowdAnim, type CrowdPoseOpts, crowdPosition, type PoseAngles } from './crowd-pose.ts';
export { type Figure, figureGeo } from './figure.ts';
export { armClash, evalBlendedPoint, evalPosePoint, type PoseValues, zeroPose } from './fk.ts';
export { WEAPON_ANCHOR, type WeaponOpts, type WeaponType } from './gear.ts';
export type { LegOpts } from './legs.ts';
export type { ArmOpts, HandOpts } from './limbs.ts';
export { type PreviewView, previewFigure } from './preview.ts';
export type { FigRagOpts, FigureOpts, Paint, Prims, Radius } from './prims.ts';
export { FIG_COL, FIG_PIV, JOINT, PART, SKIN, WEAPON_PART } from './rig.ts';
export type { BlendOpts } from './skin.ts';
