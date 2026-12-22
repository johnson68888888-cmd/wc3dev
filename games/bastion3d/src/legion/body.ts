// Equip a clone of the same skeleton for its time on the throne and on the field.
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { HOST_WEAPONS } from '../data/legion.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { hostAsset } from './assets.ts';

export function hostBody(
  id: string,
): { scene: T.Object3D; animations: T.AnimationClip[]; held: T.Mesh | null } | undefined {
  const data = hostAsset(id);
  const item = HOST_WEAPONS[id];
  const weapon = item ? hostAsset(item) : null;
  if (!data || weapon === undefined) return;
  const scene = clone(data.scene);
  padRig(scene);
  let held: T.Mesh | null = null;
  if (weapon) {
    const mount = scene.userData.equipment;
    const grip = scene.getObjectByName(mount?.grip ?? 'MaceGrip');
    if (!grip) throw Error(`Missing grip: ${id}`);
    const handle = new T.Group();
    handle.name = 'Handle';
    handle.position.fromArray(mount?.offset ?? [0, 0.118, 0]);
    handle.scale.setScalar(mount?.scale ?? 0.54);
    grip.add(handle);
    const prop = weapon.scene.clone();
    handle.add(prop);
    held = prop.getObjectByProperty('isMesh', true) as T.Mesh;
  }
  return { scene, animations: data.animations, held };
}
