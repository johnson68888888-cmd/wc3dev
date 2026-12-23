// What the great sword leaves in the air: a sheet of night behind the blade, black, and at its outer edge one thin cold
// line; awake, a sheet of fire. One unbroken ribbon along the way the blade has come; only a blow draws it.
import { fbm, snoise } from '@wc3dev/render';
import { attribute, mix, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { coverInk } from './sun-ink.ts';
import { paleFire } from './sword-fire.ts';

const [KEPT, FINE] = [64, 6];
/** Seconds it stays: the cold night, and the fire. */
const [LASTS, BURNS] = [0.2, 0.34];
/** Metres in one step that are no swing any more. */
const JUMP = 45;
interface Trace {
  at: number;
  /** Root and tip of the blade, and how hard it cuts 0..1. */
  p: readonly number[];
  power: number;
}
type Sun = ReturnType<typeof uniform<'float', number>>;
/** The night: a dark veil and one thin cold line. `a`: across the blade 0..1, seconds left 0..1, power. */
function coldSheet(a: T.Node<'vec3'>): T.Node<'vec4'> {
  const left = a.y.mul(a.z);
  const edge = smoothstep(0.94, 0.975, a.x).mul(smoothstep(1, 0.985, a.x));
  const veil = smoothstep(0.25, 0.95, a.x).mul(left).mul(0.72);
  const glow = smoothstep(0.7, 0.96, a.x).mul(left);
  const light = mix(vec3(0.012, 0.004, 0.03), vec3(0.3, 0.12, 0.62), glow.mul(0.4)).mul(veil);
  return vec4(light.add(vec3(2.1, 2.2, 2.7).mul(edge).mul(a.y.pow(0.6)).mul(a.z)), veil);
}
/** The fire: threads drawn out along the sweep, that thin from the hilt outwards and last longest at the point. */
function fireSheet(a: T.Node<'vec3'>): T.Node<'vec4'> {
  const age = a.y.oneMinus();
  // the moment the blade was there: a thread stays where it was laid, and only drifts
  const laid = GU.uTime.sub(age.mul(BURNS));
  const drift = snoise(vec3(a.x.mul(2.5), laid.mul(9), GU.uTime.mul(1.4)))
    .mul(0.12)
    .mul(age.add(0.3));
  const x = a.x.add(drift);
  const broad = fbm(vec3(x.mul(5), laid.mul(9), 3));
  const fine = snoise(vec3(x.mul(17), laid.mul(13), 8));
  // torn into strings from the hilt outwards; the last of it is a thread behind the point
  const left = broad.mul(0.6).add(fine.mul(0.3)).add(x.mul(1.25)).sub(0.72).sub(age.mul(0.62));
  const there = smoothstep(0, 0.09, left)
    .mul(smoothstep(1.02, 0.985, x))
    .mul(smoothstep(0, 0.25, a.y))
    .mul(a.z);
  const heat = smoothstep(0, 0.55, left)
    .sub(age.mul(0.45))
    .add(smoothstep(0.9, 0.98, a.x).mul(a.y).mul(0.5));
  return vec4(paleFire(heat).mul(there), there.mul(0.55));
}
type Sheet = (a: T.Node<'vec3'>) => T.Node<'vec4'>;
function sheetInk(sun: Sun, own?: Sheet): T.Material {
  const m = coverInk();
  const a = attribute<'vec3'>('aCut', 'vec3');
  m.colorNode = own ? own(a) : mix(coldSheet(a), fireSheet(a), sun);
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

  constructor(own?: Sheet) {
    const rows = KEPT * FINE;
    this.at = new T.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(T.DynamicDrawUsage);
    this.cut = new T.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(T.DynamicDrawUsage);
    const index: number[] = [];
    for (let k = 0; k + 1 < rows; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    this.geo.setAttribute('position', this.at).setAttribute('aCut', this.cut).setIndex(index);
    this.mesh = new T.Mesh(this.geo, sheetInk(this.sun, own));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  private get lasts(): number {
    return this.sun.value > 0.5 ? BURNS : LASTS;
  }
  /** He was not to be seen: the next blow begins a new sheet. */
  forget(): void {
    this.past = [];
  }
  /** The blade is now between `root` and `tip`; `blow`: whether it cuts at all. */
  follow(dt: number, root: T.Vector3, tip: T.Vector3, blow: boolean): void {
    if (dt <= 0) return;
    this.clock += dt;
    const [last] = this.past;
    const p = [root.x, root.y, root.z, tip.x, tip.y, tip.z];
    const moved = last ? Math.hypot(p[3] - last.p[3], p[4] - last.p[4], p[5] - last.p[5]) : 0;
    const want = blow && moved < JUMP ? Math.min(1, Math.max(0, (moved / dt - 45) / 70)) : 0;
    const was = last?.power ?? 0;
    this.past.unshift({ at: this.clock, p, power: moved < JUMP ? was + (want - was) * (1 - Math.exp(-dt * 40)) : 0 });
    this.past = this.past.filter((t) => this.clock - t.at < this.lasts).slice(0, KEPT);
  }
  draw(): void {
    const { past, at, cut } = this;
    this.mesh.visible = past.some((t) => t.power > 0.02);
    if (!this.mesh.visible) return;
    let n = 0;
    for (let k = 0; k + 1 < past.length; k++) {
      const four = [past[k - 1] ?? ahead(past), past[k], past[k + 1], past[Math.min(past.length - 1, k + 2)]];
      for (let f = 0; f < FINE; f++) {
        const u = f / FINE;
        const q = four[1].p.map((_, i) => curve(four, i, u));
        const age = this.clock - (four[1].at + (four[2].at - four[1].at) * u);
        const left = Math.max(0, 1 - age / this.lasts);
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
/** Where the blade goes next if it keeps to its curve: without it the newest stretch would be straight. */
function ahead([a, b, c = b]: Trace[]): Trace {
  return { ...a, at: 2 * a.at - b.at, p: a.p.map((v, i) => 3 * v - 3 * b.p[i] + c.p[i]) };
}
/** Smooth way of the `i`th measure from the second to the third of `four`; frames are not all of a length. */
function curve([a, b, c, d]: readonly Trace[], i: number, u: number): number {
  const span = c.at - b.at;
  const from = ((c.p[i] - a.p[i]) / (c.at - a.at || 1)) * span;
  const to = ((d.p[i] - b.p[i]) / (d.at - b.at || 1)) * span;
  const [u2, u3] = [u * u, u * u * u];
  return b.p[i] * (2 * u3 - 3 * u2 + 1) + from * (u3 - 2 * u2 + u) + c.p[i] * (3 * u2 - 2 * u3) + to * (u3 - u2);
}
