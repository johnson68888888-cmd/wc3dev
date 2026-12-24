// The beast of the fourth card: a whole lion that is made of starlight when it comes and when it goes, and steps out of
// a card through the card's own face.
import { snoise, sstep } from '@wc3dev/render';
import { cameraPosition, float, mix, normalWorld, positionWorld, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { FAR_BODY, swapBodies } from '../../caldera/canyon-lod.ts';
import { clipOf } from '../../data/arcane.ts';
import { Puppet, shade } from '../../legion/puppet.ts';
import { CAM } from '../../render/camera.ts';
import { vec4Dial } from '../../sky/cosmos-ink.ts';
import { coat } from '../coat.ts';
import { arcaneModel } from '../files.ts';

/** Height it was made at. */
const MADE = 2;
const FAR = 90;
export class BeastBody {
  readonly root: T.Object3D;
  private readonly rig = new Puppet(arcaneModel('BEAST'));
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  private readonly power = uniform(1);
  private readonly gone = uniform(0);
  private readonly grain = uniform(1);
  /** What lies behind this plane is still in the card. */
  private readonly face = vec4Dial();
  private asked = false;

  constructor() {
    this.root = this.rig.root;
    let mat: T.Material | undefined;
    this.root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.name === FAR_BODY) this.far.push(o);
      else if (o.layers.isEnabled(0)) this.near.push(o);
      if (!(o.material instanceof T.MeshStandardMaterial)) return;
      mat ??= this.hide(o.material);
      o.material = mat;
    });
    shade(this.root, true);
  }
  private hide(src: T.MeshStandardMaterial): T.Material {
    const m = coat(src, this.power);
    const { gone, grain, face } = this;
    const cell = positionWorld.mul(grain);
    const n = snoise(cell)
      .mul(0.34)
      .add(snoise(cell.mul(3.3)).mul(0.16))
      .add(0.5);
    const left = n.sub(gone.mul(1.12).sub(0.06)).toVar();
    const out = positionWorld.dot(face.xyz).sub(face.w).toVar();
    m.maskNode = left.greaterThan(0).and(out.greaterThan(0));
    // the night of its coat is deep, not bright: only mane and marks are pale
    const ink = src.map ? texture(src.map).rgb : vec3(0.4);
    const pale = smoothstep(0.35, 0.75, ink.r);
    m.colorNode = mix(ink.mul(0.42), ink, pale);
    m.roughnessNode = float(0.78);
    const eye = positionWorld.sub(cameraPosition).normalize();
    const rim = normalWorld.dot(eye).abs().min(1).oneMinus();
    const seam = sstep(0.12, 0, left)
      .mul(sstep(0, 0.05, gone))
      .add(out.mul(grain).mul(-3).exp().min(1).mul(0.9));
    const own = m.emissiveNode as T.Node<'vec3'>;
    m.emissiveNode = own.add(vec3(0.5, 0.4, 1.3).mul(rim.pow(3)).mul(0.34)).add(vec3(1.3, 1.05, 2.3).mul(seam));
    return m;
  }
  /** At `p` looking along `yaw`, `tall` metres high, second `t` of `clip`; `gone` 0..1 of it back to starlight. */
  show(
    clip: 'Pounce' | 'Reign',
    t: number,
    p: readonly number[],
    yaw: number,
    tall: number,
    gone: number,
    face: readonly [number, number, number, number] = [0, 1, 0, -1e4],
  ): void {
    if (gone >= 1) return;
    this.asked = true;
    const { root } = this;
    root.position.set(p[0], p[1], p[2]);
    root.rotation.y = yaw - Math.PI / 2;
    root.scale.setScalar(tall / MADE);
    this.gone.value = gone;
    this.grain.value = 7 / tall;
    this.face.value.set(...face);
    this.power.value = 0.16 + 1.4 * gone;
    const { seconds } = clipOf('BEAST', clip);
    this.rig.pose(clip, Math.min(0.9999, Math.max(0, t / seconds)), 1);
    root.updateMatrixWorld(true);
    swapBodies(this.near, this.far, CAM.dist > FAR);
  }
  /** Where a bone of it is, `ahead` metres on along its own bone. */
  at(name: string): [number, number, number] {
    const b = this.root.getObjectByName(name);
    if (!b) throw Error(`The beast has no bone ${name}`);
    const { x, y, z } = b.getWorldPosition(new T.Vector3());
    return [x, y, z];
  }
  end(): void {
    this.root.visible = this.asked;
    this.asked = false;
  }
}
