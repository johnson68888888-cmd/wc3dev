// Give both neutral collections a +Z heading and measure only the loaded meshes, before preview effects.
import * as T from 'three/webgpu';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { finishCanyon } from '../caldera/canyon-surface.ts';
import { canyonFile } from '../caldera/files.ts';
import type { CanyonModel } from '../data/canyon-lab.ts';
import { THORNWOOD_MODELS } from '../data/thornwood-lab.ts';
import { SiteLabel } from '../scenario/site-label.ts';
import { groundY } from '../world/heights.ts';
import { woodlandFile } from './woodland-files.ts';
import { WoodlandLights } from './woodland-lights.ts';

export type Stand = {
  item: CanyonModel;
  forest: boolean;
  triangles: number;
  effects?: WoodlandLights;
  root: T.Group;
  top: number;
  label?: SiteLabel;
  owned: boolean;
  gate?: T.Mesh;
  mixer: T.AnimationMixer;
  clips: T.AnimationClip[];
  action?: T.AnimationAction;
};

export async function mount(item: CanyonModel): Promise<Stand> {
  const forest = THORNWOOD_MODELS.includes(item);
  const { scene, animations: clips } = await (forest ? woodlandFile : canyonFile)(item.model);
  const root = forest && 'actor' in item ? new T.Group() : scene;
  if (scene !== root) {
    scene.rotation.y = -Math.PI / 2;
    root.add(scene);
  }
  let triangles = 0;
  scene.traverse((o) => {
    if (o instanceof T.Mesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  root.position.set(item.x, groundY(item.x, item.z) + (item.lift ?? 0), item.z);
  root.scale.setScalar(item.scale);
  root.rotation.y = item.yaw ?? ('actor' in item ? 0 : -Math.PI / 2);
  const gate = finishCanyon(root, item.model);
  if (item.model === 'rails') triangles *= 2;
  if (!forest) await coarseTwins(root, item.model);
  const effects = forest ? new WoodlandLights(root, item.model) : undefined;
  const label = 'landmark' in item ? new SiteLabel(item.name) : undefined;
  const top = label ? new T.Box3().setFromObject(root).max.y : 0;
  return {
    item,
    forest,
    triangles,
    effects,
    root,
    top,
    owned: false,
    label,
    gate,
    mixer: new T.AnimationMixer(root),
    clips,
  };
}
