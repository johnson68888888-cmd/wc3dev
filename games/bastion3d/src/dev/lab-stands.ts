// Give both neutral collections a +Z heading and measure only the loaded meshes, before preview effects.
import * as T from 'three/webgpu';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { finishCanyon } from '../caldera/canyon-surface.ts';
import { canyonFile } from '../caldera/files.ts';
import { press } from '../caldera/press.ts';
import type { Spell } from '../data/caldera.ts';
import { poseAt } from '../data/caldera-beat.ts';
import { circuit } from '../data/canyon-drill.ts';
import type { CanyonModel } from '../data/canyon-lab.ts';
import { STAG } from '../data/lords.ts';
import { THORNWOOD_MODELS } from '../data/thornwood-lab.ts';
import { SiteLabel } from '../scenario/site-label.ts';
import { rushClip } from '../thornwood/rush-clip.ts';
import { WoodlandLights } from '../thornwood/woodland-lights.ts';
import { groundY } from '../world/heights.ts';
import type { Motion } from './lab-motions.ts';
import { originalFile, woodlandFile, woodlandShadow } from './woodland-files.ts';
import type { Work } from './woodland-kit.ts';
import { woodlandWork } from './woodland-stage.ts';

type Version = {
  triangles: number;
  effects?: WoodlandLights;
  work?: Work;
  root: T.Group;
  gate?: T.Mesh;
  mixer: T.AnimationMixer;
  clips: T.AnimationClip[];
};
export type Stand = Version & {
  item: CanyonModel;
  forest: boolean;
  versions: { original: Version; optimized: Version };
  top: number;
  label?: SiteLabel;
  owned: boolean;
  action?: T.AnimationAction;
};

const withRush = (model: string, clips: T.AnimationClip[]): T.AnimationClip[] =>
  model === STAG ? [...clips, rushClip(clips)] : clips;

async function version(item: CanyonModel, forest: boolean, original: boolean): Promise<Version> {
  const file = original ? originalFile : forest ? woodlandFile : canyonFile;
  const { scene, animations } = await file(item.model);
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
  if (!original) await coarseTwins(root, item.model, forest ? woodlandShadow(item.model) : undefined);
  const effects = forest ? new WoodlandLights(root, item.model) : undefined;
  const work = forest ? woodlandWork(root, item.model) : undefined;
  return {
    triangles,
    effects,
    work,
    root,
    gate,
    mixer: new T.AnimationMixer(root),
    clips: withRush(item.model, animations),
  };
}

export async function mount(item: CanyonModel): Promise<Stand> {
  const forest = THORNWOOD_MODELS.includes(item);
  const [optimized, original] = await Promise.all([version(item, forest, false), version(item, forest, true)]);
  const label = 'landmark' in item ? new SiteLabel(item.name) : undefined;
  const top = label ? new T.Box3().setFromObject(original.root).max.y : 0;
  return { ...optimized, item, forest, versions: { original, optimized }, top, owned: false, label };
}

/** The active stand is shared with visiting aura actors. Swap only its drawable, keeping labels and the walk clock. */
export function swapStand(s: Stand, original: boolean): void {
  const next = original ? s.versions.original : s.versions.optimized;
  const old = s.root;
  if (next.root === old) return;
  next.root.position.copy(old.position);
  next.root.quaternion.copy(old.quaternion);
  next.root.visible = old.visible;
  old.parent?.add(next.root);
  old.removeFromParent();
  Object.assign(s, next);
  if (!s.action) return;
  const clip = s.clips.find((c) => c.name === s.action?.getClip().name);
  if (!clip) throw Error(`Missing alternate clip for ${s.item.model}`);
  const phase = s.action.time / s.action.getClip().duration;
  s.mixer.stopAllAction();
  s.action = s.mixer.clipAction(clip).reset().play();
  s.mixer.setTime(phase * clip.duration);
}

/** Clips of the motions that have none of their own name. */
const CLIPS: Partial<Record<Motion, string>> = {
  ...{ Spar: 'Attack', Aura: 'Idle', Cast: 'Attack', Cast2: 'Attack', Cast3: 'Rush' },
};
/** Plays `motion`'s clip from its start on the stand's own spot, facing +Z. */
export function pose(stand: Stand, motion: Motion): void {
  const { item, mixer, clips, root } = stand;
  if (!('actor' in item)) return;
  const name = CLIPS[motion] ?? motion;
  const clip = clips.find((c) => c.name === name);
  if (!clip) throw Error(`${item.name}: missing ${name}`);
  mixer.stopAllAction();
  stand.action = mixer.clipAction(clip).reset().play();
  mixer.update(0);
  root.position.set(item.x, groundY(item.x, item.z), item.z);
  root.rotation.y = 0;
}

/** Shows the mountain lord `age` seconds into a cast, on the same beats as in the field. */
export function castPose({ action, mixer, clips }: Stand, spell: Spell | undefined, age: number): void {
  const slam = clips.find((c) => c.name === 'Fissure');
  mixer.setTime(poseAt(spell, age));
  if (!action || !slam) return;
  press(action, mixer.clipAction(slam), spell, age);
  mixer.update(0);
}

const path = { x: 0, z: 0, yaw: 0 };
/** Puts an actor `distance` body lengths round its practice lap; the overview keeps the lap small. */
export function walk({ root, item }: Stand, distance: number, overview = false): void {
  circuit(path, distance, overview ? 0.92 : 1.56, overview ? 4.8 : 6.1);
  root.rotation.y = path.yaw;
  const x = item.x + path.x - (overview ? 0.92 : 0);
  const z = item.z + path.z - (overview ? 2.4 : 0);
  root.position.set(x, groundY(x, z), z);
}
