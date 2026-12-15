// Models drawn by `npm run shots` (scripts/model-shots.ts): each hero and soldier with its rest pose first, then
// the poses that stress the joints most (aim, swing, ritual), from the same pose tables the game animates with.
import { FIG_PIV, type PoseValues, zeroPose } from '@wc3dev/figure';
import { Kit } from '@wc3dev/kit';
import { merge, tag, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { cocoon, HORDE_MODELS } from '../buildings/horde-models.ts';
import { FIRE_IDLE_POSE, FIRE_THROW_POSE } from '../data/firebearer-pose.ts';
import { GUARD_IDLE_POSE } from '../data/hero-pose.ts';
import { HORDE_KEYS, type HordeKey, TISSUE } from '../data/horde-art.ts';
import { HORDE_TABLE } from '../data/horde-buildings.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, type WeaponPose } from '../data/pose.ts';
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

/** Rigid geometry with the same linear palette as the building material, for the CPU rasterizer. */
function hordeShot(key: HordeKey, site = false): ShotModel {
  const palette = Object.fromEntries(
    Object.entries(TISSUE).map(([name, rgb]) => [
      name,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb) }),
    ]),
  );
  const kit = new Kit(palette);
  if (site) cocoon(kit, key);
  else HORDE_MODELS[key](kit);
  const geo = merge(
    kit
      .merged()
      .map(({ geo, mat }) => tag(geo, 0, (mat as THREE.MeshBasicMaterial).color.toArray() as [number, number, number])),
  );
  const { w, h } = HORDE_TABLE[key];
  return { name: site ? 'cocoon' : key, geo, piv: FIG_PIV, poses: { idle: zeroPose({}) }, span: Math.max(w, h) * 1.28 };
}

export const SHOT_MODELS: readonly ShotModel[] = [
  ...HORDE_KEYS.map((key) => hordeShot(key)),
  hordeShot('nest', true),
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
