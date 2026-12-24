// The melt of the corrupted furnace: what glows behind its torn mouth, and the iron that runs down the ramp, crusts
// over and goes dark.
import { fbm, snoise } from '@wc3dev/render';
import { mix, normalView, positionLocal, positionViewDirection, smoothstep, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { ironGlow } from './iron-works.ts';

/** The ramp as it lies: metres out, metres high. */
const RAMP = [
  [16, 5.35],
  [22, 4.65],
  [27.5, 3.5],
  [31.5, 0],
] as const;
/** Height of its steps `z` metres out. */
export function rampAt(z: number): number {
  for (const [i, [to, low]] of RAMP.entries()) {
    if (z > to) continue;
    const [from, high] = RAMP[Math.max(0, i - 1)];
    return i ? high + ((low - high) * (z - from)) / (to - from) : low;
  }
  return 0;
}
const END = 37;

export class IronRun {
  readonly group = new T.Group();
  /** Metres out the iron has come, how hot it still is, and the light inside. */
  private readonly front = uniform(0);
  private readonly heat = uniform(0);
  private readonly inside = uniform(0);
  private readonly sheet: T.Mesh;

  constructor() {
    const hall = new T.Mesh(new T.BoxGeometry(10.4, 9.6, 9).translate(0, 9.6, 9.4), this.furnace());
    this.sheet = new T.Mesh(this.bed(), this.iron());
    this.group.add(hall, this.sheet);
  }
  /** The ramp's surface, spreading at its foot. */
  private bed(): T.BufferGeometry {
    const geo = new T.PlaneGeometry(1, 1, 22, 60);
    const at = geo.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const [u, v] = [at.getX(i), at.getY(i) + 0.5];
      const z = 13 + (END - 13) * v;
      const wide = 7.4 + 5 * Math.max(0, (z - 29) / 8);
      at.setXYZ(i, u * wide, rampAt(z) + 0.8 - 1.4 * u * u, z);
    }
    geo.computeVertexNormals();
    return geo;
  }
  private furnace(): T.Material {
    const m = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false });
    const p = positionLocal;
    const boil = fbm(vec3(p.x.mul(0.35), p.y.mul(0.35).sub(GU.uTime.mul(0.8)), p.z.mul(0.35)))
      .mul(0.5)
      .add(0.5);
    // white at the bed, and bars of slag before a dark red vault
    const low = smoothstep(11.5, 5, p.y);
    const slag = smoothstep(0.05, 0.4, snoise(vec3(p.x.mul(0.8), p.y.mul(0.3), p.z.mul(0.8))).abs());
    const k = low.mul(low).mul(0.95).add(boil.mul(0.42)).sub(0.08);
    m.colorNode = ironGlow(k.mul(slag.mul(0.6).add(0.4)).mul(this.inside.mul(0.7).add(0.2)));
    return m;
  }
  private iron(): T.Material {
    const m = new T.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.2, side: T.DoubleSide });
    const p = positionLocal;
    const run = vec3(p.x.mul(0.55), p.z.mul(0.28).sub(GU.uTime.mul(this.heat).mul(0.75)), 2);
    const flow = fbm(run).mul(0.5).add(0.5);
    const torn = snoise(vec3(p.x.mul(0.9), 4, p.z.mul(0.16))).mul(1.7);
    const edge = snoise(vec3(p.z.mul(0.4), 7, 1))
      .mul(0.6)
      .add(3.2)
      .add(smoothstep(29, 37, p.z).mul(2.4));
    const left = this.front.add(torn).sub(p.z).min(edge.sub(p.x.abs()).mul(2));
    m.maskNode = left.greaterThan(0);
    // crust gathers in plates as it cools and the seams between them go last
    const seams = smoothstep(0.35, 0, snoise(vec3(p.x.mul(0.8), 1, p.z.mul(0.7))).abs());
    const hot = this.heat
      .mul(0.6)
      .add(flow.mul(this.heat.mul(0.55).add(0.2)))
      .add(seams.mul(this.heat.mul(0.45)))
      .sub(0.36);
    const lip = smoothstep(0.7, 0, left).mul(this.heat).mul(0.35);
    m.colorNode = mix(vec3(0.03, 0.026, 0.025), vec3(0.07, 0.05, 0.045), flow);
    const deep = normalView.dot(positionViewDirection).abs().min(1).mul(0.2).add(0.8);
    m.emissiveNode = ironGlow(hot.add(lip).mul(deep).max(0));
    return m;
  }
  /** `b`: seconds since the frame went, below 0 while the mouth is shut; `glow` 0..1 of the fire inside. */
  frame(b: number, glow: number, now: number): void {
    this.sheet.visible = b > 0;
    this.front.value = 13 + 25 * (1 - Math.exp(-Math.max(0, b) * 1.5));
    this.heat.value = Math.exp(-Math.max(0, b - 1.6) * 0.16);
    this.inside.value = glow * (b > 0 ? 0.35 + 0.65 * Math.exp(-b * 0.1) : 1) * (1 + 0.06 * Math.sin(now * 13));
  }
}
