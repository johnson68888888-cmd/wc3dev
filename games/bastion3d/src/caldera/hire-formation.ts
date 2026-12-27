// A matching pair of crowds (body and rigid weapon) for repeated hires. The regular field rig still drives
// portraits, the first few actors, spell sockets and individually lit weapons.
import { TAU } from '@wc3dev/core';
import { Crowd } from '@wc3dev/figure';
import { floatAttribute } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { DWARVES, WARDENS } from '../data/frontier.ts';
import { UNIT_VIEW } from '../data/view-units.ts';
import { painted } from '../render/figure-glb.ts';
import { armyIndex, formationIndex } from '../render/figure-lod.ts';
import { scene } from '../render/render.ts';
import { bakeEquipped } from '../render/skin-palette.ts';
import { GU } from '../render/uniforms.ts';
import { CASTER } from './canyon-lod.ts';

const equipped = new Set<string>([...DWARVES, ...WARDENS]);
const formations: Formation[] = [];
const rim = new T.Color(0);

/** A rigid accessory follows the final joint with full weight. The GLB's hand offset is already in its palette. */
function weights(geo: T.BufferGeometry, joint: number): void {
  const count = geo.getAttribute('position').count;
  const ids = new Float32Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    ids[i * 4] = joint;
    weights[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
}

function part(mesh: T.Mesh, tex: T.DataTexture, joint: number): Crowd {
  const src = mesh.material;
  if (!(src instanceof T.MeshStandardNodeMaterial) || !src.map || !src.metalnessMap)
    throw Error(`Missing equipment surface ${mesh.name}`);
  const mat = painted({ tex, map: src.map, surface: src.metalnessMap, rim, rate: 1 }, { rim: [0, 0, 0] });
  const group = new Crowd(new T.BufferGeometry(), mat, UNIT_VIEW.crowd);
  const g = group.geo;
  const source = mesh.geometry;
  // Match the soldier layout so all formations use the already compiled colour, depth and shadow pipelines.
  for (const key of ['position', 'normal', 'uv']) g.setAttribute(key, floatAttribute(source.getAttribute(key)));
  if (mesh instanceof T.SkinnedMesh) {
    for (const key of ['skinIndex', 'skinWeight']) g.setAttribute(key, floatAttribute(source.getAttribute(key), 4));
  } else weights(g, joint);
  g.setAttribute('aPart', new T.BufferAttribute(new Float32Array(source.getAttribute('position').count), 1));
  g.setIndex(source.index);
  g.boundingSphere = source.boundingSphere;
  return group;
}

export class Formation {
  readonly body: Crowd;
  readonly prop: Crowd;
  readonly fine: T.BufferAttribute;
  readonly coarse: T.BufferAttribute;
  readonly mass: T.BufferAttribute;
  readonly horizon: T.BufferAttribute;
  readonly shadow: T.BufferAttribute;
  readonly hand: T.BufferAttribute;
  readonly weapon: T.BufferAttribute;
  readonly small: T.BufferAttribute;
  readonly idle: number;

  constructor(
    root: T.Group,
    clips: T.AnimationClip[],
    mass: T.BufferAttribute,
    small: T.BufferAttribute,
    horizon: T.BufferAttribute,
    tinyShadow: T.BufferAttribute,
    hand: T.BufferAttribute,
  ) {
    const meshes: T.Mesh[] = [];
    root.traverse((o) => {
      if (o instanceof T.Mesh) meshes.push(o);
    });
    const body = meshes.find((m) => m instanceof T.SkinnedMesh && m.name !== CASTER);
    const prop = meshes.find((m) => !(m instanceof T.SkinnedMesh));
    const shadow = meshes.find((m) => m.name === CASTER)?.geometry.index;
    const idle = T.AnimationClip.findByName(clips, 'Idle');
    if (!(body instanceof T.SkinnedMesh) || !body.geometry.index || !prop?.geometry.index || !shadow || !idle)
      throw Error(`Incomplete formation ${root.name}`);
    const tex = bakeEquipped(root, body, prop, clips);
    this.body = part(body, tex, body.skeleton.bones.length);
    this.prop = part(prop, tex, body.skeleton.bones.length);
    this.fine = body.geometry.index;
    this.coarse = shadow;
    this.mass = mass;
    this.horizon = horizon;
    this.shadow = tinyShadow;
    this.hand = hand;
    this.weapon = prop.geometry.index;
    this.small = small;
    this.body.shadowFrom(shadow);
    this.idle = idle.duration;
  }

  add(
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    time: number,
    step: number,
    phase: number,
    walk: number,
    attack: number,
  ): void {
    const m = this.body.next;
    m.x = x;
    m.y = y;
    m.z = z;
    m.yaw = yaw;
    m.s = scale;
    m.ph = step * TAU;
    m.mt = phase % 1;
    m.vr = time / this.idle - GU.uTime.value / 6;
    m.b0 = walk;
    m.b1 = attack;
    this.body.add();
    this.prop.add(m);
  }
}

export async function formationFor(
  key: string,
  root: T.Group,
  clips: T.AnimationClip[],
): Promise<Formation | undefined> {
  // Prayer particles need both live sockets even during a heal.
  if (!equipped.has(key) || key === 'ivory-priestess') return;
  const [mass, small, horizon, shadow, hand] = await Promise.all([
    armyIndex(key, 'mass'),
    armyIndex(key, 'prop'),
    armyIndex(key, 'horizon'),
    armyIndex(key, 'shadow'),
    armyIndex(key, 'hand'),
  ]);
  const formation = new Formation(root, clips, mass, small, horizon, shadow, hand);
  // Warm one pair so recruiting the fourth soldier doesn't compile new pipelines in battle.
  if (!formations.length) scene.add(formation.body.group, formation.prop.group);
  formations.push(formation);
  return formation;
}

export function beginHires(): void {
  for (const { body, prop } of formations) {
    body.begin();
    prop.begin();
  }
}

export function endHires(distance: number, lod: number): void {
  for (const entry of formations) {
    const { body, prop } = entry;
    if (body.n === 0 && body.geo.instanceCount === 0) continue;
    // Same pipelines as ordinary soldiers. Only attach populated pairs to the scene.
    if (!body.group.parent) scene.add(body.group, prop.group);
    body.end();
    prop.end();
    formationIndex(body, entry, distance, lod);
    const index =
      body.geo.index === entry.fine ? entry.weapon : body.geo.index === entry.horizon ? entry.hand : entry.small;
    if (prop.geo.index !== index) prop.geo.setIndex(index);
  }
}
