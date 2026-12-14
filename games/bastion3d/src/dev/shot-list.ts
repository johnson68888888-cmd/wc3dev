// Models drawn by `npm run shots` (scripts/model-shots.ts): each hero and soldier with its rest pose first, then
// the poses that stress the joints most (aim, swing, ritual), from the same pose tables the game animates with.
import { FIG_PIV, type PoseValues, zeroPose } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import { BLADE_IDLE_POSE, BLADE_SLASH_POSE, BLADE_WIND_POSE } from '../data/blade-pose.ts';
import { FIRE_IDLE_POSE, FIRE_THROW_POSE } from '../data/firebearer-pose.ts';
import { GUARD_IDLE_POSE } from '../data/hero-pose.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, type WeaponPose } from '../data/pose.ts';
import { BLADE_RIG, bladeGeo } from '../heroes/blade-model.ts';
import { GHOUL_RIG, ghoulGeo } from '../heroes/ghoul-model.ts';
import { HERO_RIG, heroGeo } from '../heroes/hero-model.ts';
import { firebearerGeo } from '../units/firebearer-model.ts';
import { GUARD_RIG, guardsmanGeo } from '../units/guardsman-model.ts';
import { rangerGeo } from '../units/soldier-models.ts';

/** One model of the shot list: geometry, posing pivots, named poses (the first is the rest / idle pose). */
export interface ShotModel {
  name: string;
  geo: THREE.BufferGeometry;
  piv: readonly Vec3[];
  poses: Record<string, PoseValues>;
  /** world height to frame (m); default 2.4 */
  span?: number;
}

const toPose = (w: WeaponPose): PoseValues => zeroPose({ ...w, legLz: w.legSplay, legRz: -w.legSplay });
/** ghoul-pose.ts basePose(lean, armL, armR, elbow, twist, hipY) as plain numbers */
const ghoul = (lean: number, arm: number, elbow: number, twist: number, hipY: number): PoseValues =>
  zeroPose({
    lean,
    twist,
    hipY,
    headX: -lean * 0.72,
    legL: -0.26,
    legR: 0.24,
    kneeL: 0.54,
    kneeR: 0.46,
    legLz: 0.16,
    legRz: -0.16,
    armL: arm,
    armLy: -0.2,
    armLz: 0.14,
    elbowL: elbow,
    armR: arm + 0.1,
    armRy: 0.2,
    armRz: -0.14,
    elbowR: elbow,
  });

export const SHOT_MODELS: readonly ShotModel[] = [
  {
    name: 'hero',
    geo: heroGeo,
    piv: HERO_RIG.piv,
    poses: { idle: toPose(SOL_IDLE_POSE.crossbow), aim: toPose(SOL_AIM_POSE.crossbow) },
  },
  {
    name: 'blademaster',
    geo: bladeGeo,
    piv: BLADE_RIG.piv,
    poses: { idle: toPose(BLADE_IDLE_POSE), wind: toPose(BLADE_WIND_POSE), slash: toPose(BLADE_SLASH_POSE) },
  },
  {
    name: 'ghoul',
    geo: ghoulGeo,
    piv: GHOUL_RIG.piv,
    poses: { idle: ghoul(0.46, -0.78, -0.92, 0.08, -0.11), wind: ghoul(0.24, -2.05, -0.68, -0.46, -0.05) },
  },
  { name: 'guardsman', geo: guardsmanGeo, piv: GUARD_RIG.piv, poses: { idle: toPose(GUARD_IDLE_POSE) } },
  {
    name: 'firebearer',
    geo: firebearerGeo,
    piv: FIG_PIV,
    poses: { idle: toPose(FIRE_IDLE_POSE), throw: toPose(FIRE_THROW_POSE) },
  },
  {
    name: 'ranger',
    geo: rangerGeo,
    piv: FIG_PIV,
    poses: { idle: toPose(SOL_IDLE_POSE.rifle), aim: toPose(SOL_AIM_POSE.rifle) },
  },
];
