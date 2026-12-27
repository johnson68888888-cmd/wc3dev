// One machine of the sky forge on screen: its cut parts by name, and the sapphires and lenses of its painting, which
// glow with the current it is given.
import { snoise } from '@wc3dev/render';
import { mix, positionWorld, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import type { SkyId } from '../data/sky-lab.ts';
import { FORGE_SIZE } from '../data/sky-units.ts';
import { GU } from '../render/uniforms.ts';
import { groundY } from '../world/heights.ts';
import { skyModel } from './files.ts';

export const glowUniform = (): ReturnType<typeof uniform<'float', number>> => uniform(1);
/** Where one body turns into another: x the seam's height (world), y +1: whole above it, -1: whole below, 0: whole. */
export const seamUniform = (): ReturnType<typeof uniform<'vec2', T.Vector2>> => uniform(new T.Vector2());
/** The painted body, its blue stones lit by `glow` (0: dead glass). */
export function lit(
  src: T.MeshStandardMaterial,
  glow: T.Node<'float'>,
  seam?: ReturnType<typeof seamUniform>,
  /** Another light than the painted blue. */
  hue?: readonly [number, number, number],
): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  Object.assign(m, {
    map: src.map,
    normalMap: src.normalMap,
    roughnessMap: src.roughnessMap,
    metalnessMap: src.metalnessMap,
  });
  m.normalScale.copy(src.normalScale);
  m.roughness = src.roughness;
  m.metalness = src.metalness;
  m.side = src.side;
  // polished white plates would flare in the low sun
  if (src.roughnessMap) m.roughnessNode = texture(src.roughnessMap).g.mul(src.roughness).max(0.36);
  if (!src.map) return m;
  const ink = texture(src.map);
  // saturated blue only: the painted navy plates and the cool white armour stay unlit
  const stone = smoothstep(0.16, 0.42, ink.b.sub(ink.r.mul(1.1)));
  const shine = hue ? vec3(...hue).mul(ink.b) : ink.rgb;
  if (hue) m.colorNode = mix(ink.rgb, vec3(...hue).mul(ink.b.mul(0.5)), stone);
  const lamp = shine.mul(stone).mul(glow).mul(GU.uNight.mul(1.1).add(0.75));
  m.emissiveNode = lamp;
  if (!seam) return m;
  // plate after plate, not a clean cut: the edge follows blocks of the armour
  const block = positionWorld.mul(1.7).floor();
  const off = positionWorld.y
    .sub(seam.x)
    .add(snoise(block.mul(0.63)).mul(1.1))
    .toVar();
  const side = seam.y;
  m.maskNode = side.equal(0).or(off.mul(side).greaterThan(0));
  const near = off.abs().mul(-1.5).exp().mul(side.abs());
  m.emissiveNode = lamp.add(vec3(0.35, 1.2, 3.2).mul(near).mul(2.2));
  return m;
}

export class Machine {
  readonly root = new T.Group();
  readonly id: SkyId;
  readonly triangles: number;
  readonly glow = glowUniform();
  /** 0..1: energy gathered for a blow, on top of the supply. */
  charge = 0;
  private readonly parts = new Map<string, { node: T.Object3D; p: T.Vector3; q: T.Quaternion }>();

  constructor(id: SkyId, light: T.Node<'float'> | null = this.glow) {
    this.id = id;
    const model = skyModel(id).scene.clone();
    let mat: T.Material | undefined;
    let count = 0;
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) {
        if (o.name) this.parts.set(o.name, { node: o, p: o.position.clone(), q: o.quaternion.clone() });
        return;
      }
      if (!(o.material instanceof T.MeshStandardMaterial)) return;
      if (light) {
        mat ??= lit(o.material, light);
        o.material = mat;
      }
      if (o.layers.isEnabled(0)) count += (o.geometry.index?.count ?? 0) / 3;
    });
    this.triangles = count;
    model.scale.setScalar(FORGE_SIZE);
    this.root.add(model);
  }
  /** Stands it on the ground at (x, z), its front towards `yaw` (0: +z, as units count it). */
  place(x: number, z: number, yaw: number): void {
    this.root.position.set(x, groundY(x, z) - 0.04, z);
    this.root.rotation.y = yaw - Math.PI / 2;
  }
  /** World point `p` ahead, up and to the right of its foot, in metres of the model. */
  spot(p: readonly [number, number, number]): [number, number, number] {
    const { position, rotation } = this.root;
    const [s, c] = [Math.sin(rotation.y + Math.PI / 2), Math.cos(rotation.y + Math.PI / 2)];
    const [a, u, r] = [p[0] * FORGE_SIZE, p[1] * FORGE_SIZE, p[2] * FORGE_SIZE];
    return [position.x + s * a - c * r, position.y + u, position.z + c * a + s * r];
  }
  /** World point of `p`, in the axes of the part `name` as it is posed now. */
  tip(name: string, p: readonly [number, number, number]): [number, number, number] {
    this.root.updateMatrixWorld();
    const { x, y, z } = this.part(name).localToWorld(spare.set(...p));
    return [x, y, z];
  }
  /** Where a part's pivot sits in its parent, as modelled. */
  pivot(name: string): T.Vector3 {
    const p = this.parts.get(name);
    if (!p) throw Error(`${this.id} has no part ${name}`);
    return p.p;
  }
  part(name: string): T.Object3D {
    const p = this.parts.get(name);
    if (!p) throw Error(`${this.id} has no part ${name}`);
    return p.node;
  }
  /** Turns a part from its modelled pose and moves it by (x, y, z) metres in its parent's axes. */
  pose(name: string, turn: readonly [number, number, number], move: readonly [number, number, number] = STILL): void {
    const part = this.parts.get(name);
    if (!part) throw Error(`${this.id} has no part ${name}`);
    part.node.quaternion.copy(part.q).multiply(spin.setFromEuler(euler.set(...turn)));
    part.node.position.set(part.p.x + move[0], part.p.y + move[1], part.p.z + move[2]);
  }
}
const STILL = [0, 0, 0] as const;
const spare = new T.Vector3();
const spin = new T.Quaternion();
const euler = new T.Euler();
