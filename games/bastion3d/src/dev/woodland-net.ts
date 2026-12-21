// The net hunter's skill net: a real sheet of knotted hemp that opens in the air as a hanging dome, comes down rim
// first under its stone weights, drapes over whatever stands there and frays away. Stateless: set from the cast's age.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { mix, positionGeometry, smoothstep, texture, transformNormalToView, uniform, uv, vec2, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { NET_CAST as NET } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { WoodlandFx } from './woodland-fx.ts';
import { netSheet } from './woodland-props.ts';

/** Half the side of the square net, share of the radius: it covers as much ground as the circle it pins. */
const SQUARE = 0.886;
const ease = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
const q = new T.Vector3();

export class NetCast {
  readonly mesh: T.Mesh;
  private readonly open = uniform(0);
  private readonly dome = uniform(0);
  private readonly drape = uniform(0);
  private readonly fray = uniform(0);

  constructor() {
    const geo = new T.PlaneGeometry(2, 2, 40, 40).rotateX(-Math.PI / 2);
    const mat = new T.MeshStandardNodeMaterial({ side: T.DoubleSide, roughness: 0.95 });
    // the sides sag inward unevenly between the weights, so it never lies there as a flat square
    const flat = positionGeometry.xz;
    const slip = vec2(snoise(vec3(flat.mul(1.3), 5)), snoise(vec3(flat.mul(1.3), 11))).mul(0.16);
    const bow = flat.yx.pow(2).oneMinus().mul(0.13).oneMinus();
    const p = flat.mul(bow).add(slip);
    const r = p.length();
    const slack = this.open.oneMinus();
    // closed it hangs in folds; open and landed only shallow wrinkles stay
    const fold = snoise(vec3(p.mul(2.6), 3)).mul(slack.mul(0.5).add(0.05));
    // a billowing bowl in the air, a tent once something holds up its middle
    const tent = sstep(0.72, 0.13, r);
    const hang = mix(r.mul(r).oneMinus().max(0), tent, this.drape).mul(this.dome);
    mat.positionNode = vec3(p.x, 0, p.y)
      .mul(this.open.mul(NET.radius * SQUARE))
      .add(vec3(0, hang.add(fold).add(0.07), 0));
    const rot = fbm(vec3(p.mul(3), 8)).toVarying();
    const whole = smoothstep(-0.02, 0.04, rot.mul(0.5).add(0.5).sub(this.fray));
    const hemp = texture(netSheet, uv());
    mat.opacityNode = hemp.a.mul(1.25).min(1).mul(whole);
    mat.transparent = true;
    mat.alphaTest = 0.12;
    mat.colorNode = hemp.rgb.mul(0.8);
    mat.normalNode = transformNormalToView(vec3(0, 1, 0));
    this.mesh = new T.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  /** `bolt` carries the net rolled up until the lob tips over; it comes down on `end` and hangs over whatever stands
   *  `tall` metres there. */
  draw(fx: WoodlandFx, bolt: T.Vector3, end: T.Vector3, age: number, tall: number): void {
    const u = age / NET.flight;
    const after = age - NET.flight;
    const spread = ease((u - 0.42) / 0.58);
    const fray = (after - NET.settle - NET.hold) / NET.fray;
    const down = ease(after / NET.settle);
    this.mesh.visible = spread > 0.02 && fray < 1;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(bolt);
    this.mesh.position.lerp(q.copy(end).setY(groundY(end.x, end.z)), Math.min(1, Math.max(0, u - 0.7) / 0.3));
    this.open.value = spread * (1 - 0.08 * down);
    this.dome.value = 1.1 * spread * (1 - down) + Math.max(0.12, tall) * down;
    this.drape.value = down;
    this.fray.value = Math.max(0, fray);
    this.land(fx, end, after);
  }

  /** The weights knock dust out of the ground round the rim, unevenly. */
  private land(fx: WoodlandFx, end: T.Vector3, after: number) {
    const v = after / 0.7;
    if (v < 0 || v > 1) return;
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571 + dice(i, 1) * 0.4;
      const r = NET.radius * (0.92 + 0.25 * v * dice(i, 2));
      const x = end.x + Math.cos(a) * r;
      const z = end.z + Math.sin(a) * r;
      fx.dust(q.set(x, groundY(x, z) + 0.1 + 0.25 * v, z), 0.3 + 0.55 * v, i + 30, v);
    }
  }
}
