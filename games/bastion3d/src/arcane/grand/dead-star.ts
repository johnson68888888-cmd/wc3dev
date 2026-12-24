// The dead star: plates of black glass over a heart that still glows. When it breaks, every plate leaves by itself.
import { fbm, sstep } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  Fn,
  mix,
  normalGeometry,
  normalWorld,
  positionGeometry,
  positionWorld,
  rotate,
  texture,
  transformNormalToView,
  uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { vec4Dial } from '../../sky/cosmos-ink.ts';
import { flockCoat } from '../coat.ts';
import { arcanePiece } from '../files.ts';

const PLATES = 64;
/** Middles of plates spread evenly over a ball. */
const middles = Array.from({ length: PLATES }, (_, k) => {
  const y = 1 - (2 * k + 1) / PLATES;
  const r = Math.sqrt(1 - y * y);
  return new T.Vector3(Math.cos(k * 2.39996) * r, y, Math.sin(k * 2.39996) * r);
});
/** Its crust cut into plates of whole triangles, one metre in radius, each knowing its plate's middle. */
function crust(src: T.BufferGeometry): T.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  geo.center();
  geo.computeBoundingSphere();
  const r = 1 / (geo.boundingSphere?.radius ?? 1);
  geo.scale(r, r, r);
  const at = geo.attributes.position;
  const plate = new Float32Array(at.count * 4);
  const [mid, v] = [new T.Vector3(), new T.Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(at, i + k));
    mid.normalize();
    let best = 0;
    for (let k = 1; k < PLATES; k++) if (middles[k].dot(mid) > middles[best].dot(mid)) best = k;
    for (let k = 0; k < 3; k++) plate.set([...middles[best].toArray(), (best * 0.618) % 1], (i + k) * 4);
  }
  geo.setAttribute('aPlate', new T.BufferAttribute(plate, 4));
  geo.deleteAttribute('aFire');
  return geo;
}
export class DeadStar {
  readonly group = new T.Group();
  /** x light of its seams, y seconds since it broke, z how fast the plates leave, w seconds. */
  private readonly life = vec4Dial();
  private readonly down = uniform(new T.Vector3());
  private readonly shell: T.Mesh;
  private readonly heart: T.Mesh;
  private readonly back = new T.Quaternion();
  private asked = false;
  private whole = 1;

  constructor() {
    const { geo, mat } = arcanePiece('STAR');
    this.shell = new T.Mesh(crust(geo), this.glass(mat));
    this.heart = new T.Mesh(new T.SphereGeometry(0.93, 48, 32), this.lava());
    for (const m of [this.shell, this.heart]) {
      m.frustumCulled = false;
      m.castShadow = true;
      this.group.add(m);
    }
  }
  private glass(src: T.MeshStandardMaterial): T.Material {
    const m = flockCoat(src);
    const { life } = this;
    const plate = attribute<'vec4'>('aPlate', 'vec4');
    const t = life.y;
    const p = positionGeometry;
    const mid = plate.xyz.mul(0.93);
    const spin = vec3(plate.w.sub(0.5), plate.w.mul(7).fract().sub(0.5), plate.w.mul(13).fract().sub(0.5)).mul(
      t.mul(16),
    );
    const fast = plate.w.mul(5).fract().mul(0.8).add(0.6).mul(life.z);
    const fly = plate.xyz
      .mul(fast)
      .mul(t.mul(-2.4).exp().oneMinus().div(2.4))
      .add(this.down.mul(t.mul(t)));
    const left = t.mul(0.75).sub(plate.w.mul(0.4)).clamp(0, 1).oneMinus();
    m.positionNode = rotate(p.sub(mid), spin).mul(left).add(mid).add(fly);
    const turned = rotate(normalGeometry, spin);
    m.normalNode = transformNormalToView(turned).normalize();
    const ink = src.map ? texture(src.map).rgb : vec3(0.02);
    const seam = sstep(0.2, 0.62, ink.r.sub(ink.b.mul(1.1)));
    const eye = cameraPosition.sub(positionWorld).normalize();
    const graze = normalWorld.dot(eye).clamp(0, 1).oneMinus();
    // one white line where the sun still finds its edge
    const lit = sstep(0.1, 0.75, normalWorld.dot(vec3(0.5, 0.75, 0.42)));
    m.colorNode = ink.mul(seam.mul(-0.7).add(1)).mul(0.6);
    m.roughness = 0.5;
    m.emissiveNode = vec3(1.35, 0.09, 0.025)
      .mul(seam)
      .mul(life.x)
      .add(vec3(1.5, 1.45, 1.6).mul(graze.pow(7)).mul(lit).mul(0.85))
      .add(vec3(0.1, 0.02, 0.03).mul(graze.mul(graze)));
    return m;
  }
  private lava(): T.Material {
    const m = new T.MeshBasicNodeMaterial({ fog: false });
    const { life } = this;
    m.colorNode = Fn(() => {
      const flow = fbm(positionGeometry.mul(3.4).add(vec3(0, life.w.mul(0.5), 0)));
      const vein = sstep(0.16, 0, flow.abs());
      return mix(vec3(0.07, 0.004, 0.003), vec3(1.5, 0.15, 0.03), vein).mul(life.x.mul(0.7).add(0.2));
    })();
    return m;
  }
  /** `r` metres in radius at `p`, turned by `turn`; `broken` seconds since its plates left, `fast` m/s. */
  show(p: readonly number[], r: number, turn: readonly number[], heat: number, t: number, broken = 0, fast = 0): void {
    if (r < 0.05) return;
    this.asked = true;
    const { group, heart } = this;
    group.position.set(p[0], p[1], p[2]);
    group.rotation.set(turn[0], turn[1], turn[2]);
    group.scale.setScalar(r);
    this.life.value.set(heat, broken, fast / r, t);
    this.down.value.set(0, -9 / r, 0).applyQuaternion(this.back.copy(group.quaternion).invert());
    this.whole = broken > 0 ? Math.max(0, 1 - broken / 0.16) : 1;
    heart.visible = this.whole > 0.02;
    heart.scale.setScalar(Math.max(0.01, this.whole));
  }
  end(): void {
    this.group.visible = this.asked;
    this.asked = false;
  }
}
