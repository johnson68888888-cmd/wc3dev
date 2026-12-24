// The castle of the last chapter: it folds up out of the page, the walls first and the keep last, and is folded away
// again between the two pages, crushed as it goes.
import { snoise } from '@wc3dev/render';
import {
  cameraPosition,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../../render/uniforms.ts';
import { vec4Dial } from '../../sky/cosmos-ink.ts';
import { cornerHeight } from '../../world/corner-tex.ts';
import { groundY } from '../../world/heights.ts';
import { flockCoat } from '../coat.ts';
import { arcanePiece } from '../files.ts';

export class Castle {
  readonly mesh: T.Mesh;
  /** x 0..1 of it folded up, y the angle of the pages, z light, w its size. */
  private readonly life = vec4Dial();
  private readonly seat = uniform(new T.Vector3());
  private asked = false;

  constructor() {
    const { geo, mat } = arcanePiece('CASTLE');
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox as T.Box3;
    geo.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
    // one metre tall
    geo.scale(1 / (max.y - min.y), 1 / (max.y - min.y), 1 / (max.y - min.y));
    geo.deleteAttribute('aFire');
    this.mesh = new T.Mesh(geo, this.ink(mat));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  private ink(src: T.MeshStandardMaterial): T.Material {
    const m = flockCoat(src);
    const { life, seat } = this;
    const p = positionGeometry;
    // the farther from the middle, the sooner a part stands; each overshoots a little
    const far = p.xz.length().mul(1.5).min(1);
    const u = life.x.mul(1.7).sub(far.oneMinus().mul(0.7)).clamp(0, 1);
    const over = u.mul(Math.PI).sin().mul(0.16).mul(u);
    const stand = u
      .mul(u)
      .mul(u.mul(-2).add(3))
      .mul(Math.PI / 2);
    const out = p.xz.div(p.xz.length().max(0.02));
    const lean = stand.cos().sub(over).mul(p.y).mul(0.7);
    const shut = life.y.cos();
    const crush = life.y.div(Math.PI / 2).clamp(0, 1);
    const jolt = snoise(p.mul(14)).mul(crush).mul(0.05);
    const x = p.x.add(out.x.mul(lean)).mul(shut).add(jolt);
    const y = p.y.mul(stand.sin().add(over)).mul(crush.mul(-0.22).add(1)).add(jolt.mul(0.5));
    const z = p.z.add(out.y.mul(lean));
    const [s, c] = [seat.z.sin(), seat.z.cos()];
    const world = vec2(seat.x.add(x.mul(c).add(z.mul(s)).mul(life.w)), seat.y.add(z.mul(c).sub(x.mul(s)).mul(life.w)));
    // its foot follows the ground, its towers stand on the middle's
    const foot = cornerHeight(world).sub(cornerHeight(seat.xy)).mul(p.y.mul(-6).add(1).max(0));
    m.positionNode = vec3(x, y.add(foot.div(life.w)), z);
    const eye = positionWorld.sub(cameraPosition).normalize();
    const rim = normalWorld.dot(eye).abs().min(1).oneMinus();
    const day = GU.uNight.mul(-0.55).add(1);
    // old ice: white where it is thin, grey-blue in the walls
    const ink = src.map ? texture(src.map).rgb : vec3(0.6);
    const grey = ink.dot(vec3(0.3, 0.5, 0.2));
    m.colorNode = mix(ink, vec3(0.82, 0.92, 1).mul(grey.mul(1.25)), 0.72);
    m.emissiveNode = vec3(0.2, 0.27, 0.36)
      .mul(rim.mul(rim).mul(0.9).add(0.05))
      .mul(day)
      .add(vec3(0.3, 0.7, 1.5).mul(rim.pow(3)).mul(life.z));
    m.roughness = 0.3;
    return m;
  }
  show(at: { x: number; z: number; yaw: number }, size: number, up: number, fold: number, light: number): void {
    if (up <= 0) return;
    this.asked = true;
    this.mesh.position.set(at.x, groundY(at.x, at.z) + 0.12, at.z);
    this.mesh.rotation.y = at.yaw;
    this.mesh.scale.setScalar(size);
    this.seat.value.set(at.x, at.z, at.yaw);
    this.life.value.set(up, fold, light, size);
  }
  end(): void {
    this.mesh.visible = this.asked;
    this.asked = false;
  }
}
