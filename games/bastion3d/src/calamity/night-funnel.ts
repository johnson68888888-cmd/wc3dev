// The night over the fallen emperor's nest: it turns like a great whirl and is drawn down into the crystal while he
// grows, and is torn apart when he comes out.
import { fbm, snoise } from '@wc3dev/render';
import { cos, Fn, mix, sin, smoothstep, uniform, uv, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

/** Its foot and its rim over the ground, and how wide it is up there, metres. */
const SHAPE = { foot: 31, rim: 43, wide: 25, neck: 1.2 } as const;
const RINGS = 28;

function shell(share: number): T.BufferGeometry {
  const rows: T.Vector2[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS;
    const r = SHAPE.neck + (SHAPE.wide * share - SHAPE.neck) * u ** 1.9;
    rows.push(new T.Vector2(r, SHAPE.foot + (SHAPE.rim - SHAPE.foot) * u ** 0.62 * (0.7 + 0.3 * share)));
  }
  return new T.LatheGeometry(rows, 72);
}
export class NightFunnel {
  readonly group = new T.Group();
  /** x: how much of it is there 0..1, y: how fast it is torn open 0..1, z: how hard it burns. */
  private readonly life = uniform(new T.Vector3());

  constructor() {
    const ink = this.ink();
    for (const share of [1, 0.6]) {
      const m = new T.Mesh(shell(share), ink);
      m.frustumCulled = false;
      m.renderOrder = share < 1 ? 3 : 2;
      this.group.add(m);
    }
  }
  private ink(): T.Material {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
    m.blending = T.CustomBlending;
    m.blendSrc = T.OneFactor;
    m.blendDst = T.OneMinusSrcAlphaFactor;
    const { life } = this;
    m.colorNode = Fn(() => {
      const up = uv().y;
      // the arms wind tighter towards the neck
      const turn = uv()
        .x.mul(Math.PI * 2)
        .add(up.oneMinus().mul(5.5))
        .add(GU.uTime.mul(0.9));
      const p = vec3(cos(turn).mul(1.5), sin(turn).mul(1.5), up.mul(1.7).add(GU.uTime.mul(0.22)));
      const cloud = fbm(p).mul(0.5).add(0.5);
      const line = snoise(p.mul(vec3(1.5, 1.5, 0.7)).add(4)).abs();
      const vein = smoothstep(0.1, 0, line).mul(cloud);
      const body = smoothstep(0.34, 0.72, cloud);
      const ends = smoothstep(1, 0.55, up).mul(smoothstep(0, 0.08, up));
      const there = ends.mul(life.x).mul(smoothstep(life.y.mul(1.3).sub(0.3), life.y.mul(1.3), cloud));
      const dark = vec3(0.012, 0.006, 0.035).add(vec3(0.05, 0.018, 0.14).mul(body));
      const lit = mix(vec3(0.42, 0.12, 1.05), vec3(1.1, 0.95, 1.9), up.oneMinus())
        .mul(vein)
        .mul(life.z);
      return vec4(dark.mul(body).add(lit).mul(there), body.mul(0.88).mul(there));
    })();
    return m;
  }
  /** `force` 0..1 how far it has gathered, `torn` 0..1 how far it has come apart, `strain` 0..1 before it does. */
  show(force: number, torn: number, strain: number): void {
    this.group.visible = force > 0.02 && torn < 1;
    if (!this.group.visible) return;
    this.life.value.set(force, torn, 0.6 + force + 2.4 * strain);
    const wide = (0.55 + 0.45 * force) * (1 + 1.1 * torn);
    this.group.scale.set(wide, 1, wide);
  }
}
