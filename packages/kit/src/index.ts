// Public API of @wc3dev/kit: procedural buildings and props merged per material.
export { Kit, type KitPart } from './kit.ts';
export type { ChimneyOpts, DoorOpts, WindowOpts } from './openings.ts';
export {
  type BannerOpts,
  type BarrelOpts,
  type CrateOpts,
  type LanternOpts,
  type LogsOpts,
  type SackOpts,
  type StakeOpts,
  stakeGeo,
  type WheelOpts,
} from './props.ts';
export type { CrenelsOpts, FoundationOpts, GableOpts, HipOpts, LadderOpts, WallsOpts } from './structure.ts';
export type { MatRef, OptMat, Palette } from './types.ts';
