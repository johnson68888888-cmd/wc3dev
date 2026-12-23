// What the great sword leaves in the air: a sheet of night behind the blade, black, and at its outer edge one thin cold
// line. One unbroken ribbon along the way the blade has come; only a blow draws it.
import { fbm } from '@wc3dev/render';
import { attribute, mix, positionWorld, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

const [KEPT, FINE] = [26, 4];
const LASTS = 0.2;
interface Trace {
  at: number;
  /** Root and tip of the blade, and how hard it cuts 0..1. */
  p: readonly number[];
  power: number;
}
type Sun = ReturnType<typeof uniform<'float', number>>;
function sheetInk(sun: Sun): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  // across the blade 0..1, seconds left 0..1, power
  const a = attribute<'vec3'>('aCut', 'vec3');
  const left = a.y.mul(a.z);
  // fire is torn, the night is not
  const torn = fbm(positionWorld.mul(0.42).sub(vec3(0, GU.uTime.mul(3), 0)))
    .mul(0.5)
    .add(0.5);
  const frays = mix(1, smoothstep(0.1, 0.55, torn.add(a.y.mul(0.55)).sub(0.25)), sun);
  const edge = smoothstep(sun.mul(-0.07).add(0.94), 0.975, a.x).mul(smoothstep(1, 0.985, a.x));
  const veil = smoothstep(0.25, 0.95, a.x).mul(left).mul(frays).mul(0.72);
  const glow = smoothstep(0.7, 0.96, a.x).mul(left);
  const light = mix(
    vec3(0.012, 0.004, 0.03),
    mix(vec3(0.3, 0.12, 0.62), vec3(2.6, 0.85, 0.1), sun),
    glow.mul(sun.mul(0.5).add(0.4)),
  ).mul(veil);
  m.colorNode = vec4(
    light.add(
      mix(vec3(2.1, 2.2, 2.7), vec3(2.4, 1.3, 0.36), sun)
        .mul(edge)
        .mul(frays)
        .mul(a.y.pow(0.6))
        .mul(a.z),
    ),
    veil,
  );
  return m;
}
export class NightCut {
  readonly mesh: T.Mesh;
  /** 0 the cold line of the night, 1 the corona. */
  readonly sun: Sun = uniform(0);
  private past: Trace[] = [];
  private clock = 0;
  private readonly geo = new T.BufferGeometry();
  private readonly at: T.BufferAttribute;
  private readonly cut: T.BufferAttribute;

  constructor() {
    const rows = KEPT * FINE;
    this.at = new T.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(T.DynamicDrawUsage);
    this.cut = new T.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(T.DynamicDrawUsage);
    const index: number[] = [];
    for (let k = 0; k + 1 < rows; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    this.geo.setAttribute('position', this.at).setAttribute('aCut', this.cut).setIndex(index);
    this.mesh = new T.Mesh(this.geo, sheetInk(this.sun));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** The blade is now between `root` and `tip`; `blow`: whether it cuts at all. */
  follow(dt: number, root: T.Vector3, tip: T.Vector3, blow: boolean): void {
    if (dt <= 0) return;
    this.clock += dt;
    const [last] = this.past;
    const p = [root.x, root.y, root.z, tip.x, tip.y, tip.z];
    const moved = last ? Math.hypot(p[3] - last.p[3], p[4] - last.p[4], p[5] - last.p[5]) : 0;
    const want = blow && moved < 14 ? Math.min(1, Math.max(0, (moved / dt - 45) / 70)) : 0;
    const was = last?.power ?? 0;
    this.past.unshift({ at: this.clock, p, power: moved < 14 ? was + (want - was) * (1 - Math.exp(-dt * 40)) : 0 });
    this.past = this.past.filter((t) => this.clock - t.at < LASTS).slice(0, KEPT);
  }
  draw(): void {
    const { past, at, cut } = this;
    this.mesh.visible = past.some((t) => t.power > 0.02);
    if (!this.mesh.visible) return;
    let n = 0;
    for (let k = 0; k + 1 < past.length; k++) {
      const four = [past[Math.max(0, k - 1)], past[k], past[k + 1], past[Math.min(past.length - 1, k + 2)]];
      for (let f = 0; f < FINE; f++) {
        const u = f / FINE;
        const q = four[1].p.map((_, i) => curve(four[0].p[i], four[1].p[i], four[2].p[i], four[3].p[i], u));
        const age = this.clock - (four[1].at + (four[2].at - four[1].at) * u);
        const left = Math.max(0, 1 - age / LASTS);
        const power = four[1].power + (four[2].power - four[1].power) * u;
        at.setXYZ(n, q[0], q[1], q[2]);
        cut.setXYZ(n++, 0, left, power);
        at.setXYZ(n, q[3], q[4], q[5]);
        cut.setXYZ(n++, 1, left, power);
      }
    }
    this.geo.setDrawRange(0, Math.max(0, (n / 2 - 1) * 6));
    at.needsUpdate = cut.needsUpdate = true;
  }
}
/** Smooth way from b to c. */
function curve(a: number, b: number, c: number, d: number, u: number): number {
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
