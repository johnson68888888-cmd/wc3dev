// Public API of @wc3dev/figure: instanced crowds, the humanoid rig and its forward kinematics.
export { type BoneScale, type FigureBuild, type FigureRig, figureRig } from './build.ts';
export { Crowd, type CrowdMember, type CrowdOpts } from './crowd.ts';
export { armClash, evalPosePoint, type PoseValues, zeroPose } from './fk.ts';
export { FIG_PIV, JOINT, PART, WEAPON_ANCHOR } from './rig.ts';
