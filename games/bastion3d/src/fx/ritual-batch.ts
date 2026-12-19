// Frame-local pools. Every spell surface has an instance energy and colour key, without a material per actor.

import { type FxIn, showInstances, uploadFirst } from '@wc3dev/render';
import { attribute } from 'three/tsl';
import * as T from 'three/webgpu';
import { discGeo, pillarGeo, streakGeo } from '../heroes/skill-mats.ts';
import { camera, scene } from '../render/render.ts';
import { broadhead, prism, reaperGeo } from './awakening-forms.ts';
import { bronzeHours } from './clock-case.ts';
import { silverRound } from './metal-shot.ts';
import { basalt, ossuary, pavise, phantomEdge, relicSurface } from './ritual-forms.ts';
import { RITUAL } from './ritual-mats.ts';

const transform = new T.Matrix4();
const position = new T.Vector3();
const scale = new T.Vector3();
const rotation = new T.Euler(0, 0, 0, 'YXZ');
const orientation = new T.Quaternion();
const front = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
const rayDir = new T.Vector3();
const unitZ = new T.Vector3(0, 0, 1);
const pools: Batch[] = [];
/** One material per look: every batch reads its instances from its own geometry. */
const rite = attribute<'vec2'>('aRite', 'vec2');
const made = new Map<(input: FxIn) => T.Material, T.Material>();
class Batch {
  private readonly mesh: T.InstancedMesh;
  private readonly data: T.InstancedBufferAttribute;
  private count = 0;
  constructor(name: string, g: T.BufferGeometry, material: (input: FxIn) => T.Material, n: number, order: number) {
    this.data = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage);
    const own = g.clone().setAttribute('aRite', this.data);
    let mat = made.get(material);
    if (!mat) {
      mat = material({ t: rite.x, seed: rite.y });
      made.set(material, mat);
    }
    this.mesh = new T.InstancedMesh(own, mat, n);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    showInstances(this.mesh, 0);
    scene.add(this.mesh);
    pools.push(this);
  }
  private put(x: number, y: number, z: number, sx: number, sy: number, sz: number, t: number, hue: number): void {
    if (t <= 0.001 || this.count >= this.data.count || Math.min(sx, sy, sz) < 0.0001) return;
    transform.compose(position.set(x, y, z), orientation, scale.set(sx, sy, sz));
    transform.toArray(this.mesh.instanceMatrix.array, this.count * 16);
    this.data.setXY(this.count++, t, hue);
  }
  stand(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    t: number,
    hue: number,
    yaw = 0,
    lean = 0,
    twist = 0,
  ): void {
    orientation.setFromEuler(rotation.set(lean, yaw, twist));
    this.put(x, y, z, w, h, w, t, hue);
  }
  face(x: number, y: number, z: number, r: number, t: number, hue: number): void {
    orientation.copy(camera.quaternion).multiply(front);
    this.put(x, y, z, r, 1, r, t, hue);
  }
  link(x: number, y: number, z: number, tx: number, ty: number, tz: number, w: number, t: number, hue: number): void {
    rayDir.set(tx - x, ty - y, tz - z);
    const len = rayDir.length();
    if (len < 0.002) return;
    orientation.setFromUnitVectors(unitZ, rayDir.multiplyScalar(1 / len));
    this.put(x, y, z, w, w, len, t, hue);
  }
  end(): void {
    showInstances(this.mesh, this.count);
    if (this.count > 0) uploadFirst(this.data, this.count * 2);
    this.count = 0;
  }
}
const disc = discGeo();
export const RITE = {
  bed: new Batch('Aftershock', disc, RITUAL.bed, 6, 1.05),
  vapor: new Batch('Tempered air', disc, RITUAL.vapor, 120, 1.8),
  prism: new Batch('Frost spires', prism(), relicSurface, 160, 0),
  reaper: new Batch('Riven air', reaperGeo(), RITUAL.reaper, 6, 1.65),
  arrowhead: new Batch('Dawnshot', broadhead(), relicSurface, 12, 0),
  ash: new Batch('Split earth', disc, RITUAL.fissure, 16, 1),
  faults: new Batch('Faults', disc, RITUAL.faultLines, 8, 1.1),
  web: new Batch('Venom', disc, RITUAL.venom, 24, 1.2),
  wind: new Batch('Ascending fire', pillarGeo(), RITUAL.torrent, 36, 1.5),
  column: new Batch('Sun shafts', streakGeo(), RITUAL.ray, 32, 2),
  plume: new Batch('Seraph primaries', new T.PlaneGeometry(1.24, 1).translate(0, 0.5, 0), RITUAL.feather, 86, 2.45),
  hours: new Batch('Clock case', bronzeHours(), relicSurface, 1, 0),
  weight: new Batch('Clock weights', new T.OctahedronGeometry(1), relicSurface, 9, 0),
  veil: new Batch('Pendulum', disc, RITUAL.veil, 4, 2.2),
  tracer: new Batch('Silver tracer', silverRound, relicSurface, 112, 0),
  fang: new Batch('Ossuary', ossuary(), relicSurface, 68, 0),
  globe: new Batch('Dark star', disc, RITUAL.eclipse, 8, 2.6),
  star: new Batch('Flare', disc, RITUAL.mote, 192, 3.2),
  rock: new Batch('Riven basalt', basalt(), relicSurface, 224, 0),
  blade: new Batch('Wind blades', phantomEdge(), relicSurface, 32, 0),
  shield: new Batch('Ward shields', pavise(), relicSurface, 12, 0),
};
export function finishRites(): void {
  for (const pool of pools) pool.end();
}
