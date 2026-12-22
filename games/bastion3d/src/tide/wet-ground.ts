// What the water does to the ground, in one draw: wet sand that dries where it lies, foam that thins out, the warnings
// of every cast with their exact edges, the trench and the shadow that swims under it.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { atan, Fn, float, If, length, max, mix, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { fieldAt, fieldMap, groundSheet } from '../fx/ground-sheet.ts';
import type { HeatField } from '../fx/heat-field.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
const SPAN = 38;
const ZONES = 10;
/** Shape of a zone: a disc, a strip `reach` to both sides and `half` along, or a sector of half angle `half`. */
export const SHAPE = { disc: 0, strip: 1, fan: 2 } as const;

class Zone {
  readonly box = uniform(new T.Vector4());
  readonly way = uniform(new T.Vector4(0, 1, 0, 0));
  readonly state = uniform(new T.Vector4());
}

export class WetGround {
  readonly mesh: T.Mesh;
  private readonly zones = Array.from({ length: ZONES }, () => new Zone());
  private readonly map: T.DataTexture;
  private readonly corner = uniform(new T.Vector2());
  /** The rift: middle, direction, how open. */
  private readonly rift = uniform(new T.Vector4());
  private readonly riftWay = uniform(new T.Vector2(0, 1));
  private readonly shade = uniform(new T.Vector4());
  private readonly time: F;
  private used = 0;

  constructor(field: HeatField, time: F) {
    this.time = time;
    this.map = fieldMap(field);
    this.mesh = groundSheet(SPAN, this.corner, (p) => this.surface(p));
  }
  begin(x: number, z: number): void {
    this.corner.value.set(Math.round(x), Math.round(z));
    this.map.needsUpdate = true;
    this.used = 0;
    this.rift.value.w = 0;
    this.shade.value.w = 0;
  }
  /** `ready` 0..1 runs up to the blow, `show` fades the whole, `suck` 1 draws the ripples inwards. */
  zone(
    shape: number,
    x: number,
    z: number,
    yaw: number,
    reach: number,
    half: number,
    ready: number,
    show: number,
    suck = 0,
  ): void {
    if (this.used >= ZONES || show <= 0.01) return;
    const { box, way, state } = this.zones[this.used++];
    box.value.set(x, z, reach, half);
    way.value.set(Math.sin(yaw), Math.cos(yaw), shape, suck);
    state.value.set(T.MathUtils.clamp(ready, 0, 1), T.MathUtils.clamp(show, 0, 1), 0, 0);
  }
  end(): void {
    for (let k = this.used; k < ZONES; k++) this.zones[k].state.value.y = 0;
  }
  trench(x: number, z: number, yaw: number, size: number, open: number): void {
    this.rift.value.set(x, z, size, open);
    this.riftWay.value.set(Math.sin(yaw), Math.cos(yaw));
  }
  /** The leviathan under the ground at (x, z), `size` metres long, `dark` 0..1. */
  shadow(x: number, z: number, size: number, dark: number): void {
    this.shade.value.set(x, z, size, dark);
  }

  private surface(p: V2): T.Node<'vec4'> {
    return Fn(() => {
      const rough = fbm(vec3(p.mul(0.55), 3));
      const grit = snoise(vec3(p.mul(2.7), 8));
      // the field is a window: what lies at its rim thins out instead of ending in a line
      const off = p.sub(this.corner).abs();
      const near = sstep(SPAN / 2, SPAN / 2 - 5, off.x.max(off.y).add(rough.mul(2)));
      const mark = fieldAt(this.map, p.add(vec2(rough.mul(0.5), rough.mul(-0.4)).add(grit.mul(0.06)))).mul(near);
      const warn = this.warnings(p, rough, grit).toVar();
      const deep = this.under(p, rough, grit).toVar();
      const out = vec4(0).toVar();
      If(mark.x.add(mark.y).add(mark.z).add(warn.w).add(deep.w).greaterThan(0.012), () => {
        const day = mix(float(1), float(0.42), GU.uNight);
        const { x: foam, y: wet, z: film } = mark;
        // a sheet of water still running over the ground
        // threads of foam: three sizes of warped ridges, not a net of cells
        const drift = p.add(vec2(rough, rough.negate()).mul(1.3)).add(this.time.mul(vec2(0.13, 0.08)));
        const ridge = (k: number, z: number) =>
          snoise(vec3(drift.mul(k), this.time.mul(0.16).add(z)))
            .abs()
            .oneMinus();
        const web = ridge(0.62, 1).mul(0.46).add(ridge(1.7, 5).mul(0.32)).add(ridge(4.4, 9).mul(0.22));
        const lace = smoothstep(0.86, 0.985, web.add(foam.mul(0.13)).add(grit.mul(0.02)));
        const cover = smoothstep(0.12, 0.6, film.add(rough.mul(0.25)));
        const glint = smoothstep(0.55, 0.8, snoise(vec3(p.mul(1.7), this.time.mul(0.8))).add(grit.mul(0.3)));
        const damp = smoothstep(0.03, 0.5, wet.add(rough.mul(0.2))).mul(0.5);
        const water = mix(
          vec3(0.01, 0.032, 0.036),
          vec3(0.035, 0.085, 0.09),
          rough.mul(0.5).add(0.45).add(glint.mul(0.3)),
        );
        const white = vec3(0.4, 0.46, 0.46).mul(
          lace.mul(smoothstep(0.05, 0.5, foam)).add(smoothstep(0.5, 1.1, foam.add(web.mul(0.5)).sub(0.3)).mul(0.55)),
        );
        const a = max(damp, cover.mul(0.6)).toVar();
        const c = vec3(0.012, 0.022, 0.026).mul(damp).mul(cover.oneMinus()).add(water.mul(cover).mul(0.62)).toVar();
        // wet ground answers the sky in patches
        c.addAssign(vec3(0.1, 0.16, 0.18).mul(damp).mul(glint).mul(0.45));
        const foamA = white.y.mul(1.7).min(0.85);
        c.assign(c.mul(foamA.oneMinus()).add(white));
        a.assign(a.mul(foamA.oneMinus()).add(foamA));
        c.assign(c.mul(day));
        c.assign(c.mul(warn.w.mul(0.45).oneMinus()).add(warn.xyz));
        a.assign(a.mul(warn.w.mul(0.45).oneMinus()).add(warn.w.mul(0.45)));
        c.assign(c.mul(deep.w.oneMinus()).add(deep.xyz));
        a.assign(a.mul(deep.w.oneMinus()).add(deep.w));
        out.assign(vec4(c, a));
      });
      return out;
    })();
  }

  /** rgb: light of the edges and the ripples, w: how far the ground inside is darkened. */
  private warnings(p: V2, rough: F, grit: F): T.Node<'vec4'> {
    const sum = vec4(0).toVar();
    for (const { box, way, state } of this.zones)
      If(state.y.greaterThan(0.01), () => {
        const d = p.sub(box.xy);
        const ahead = d.dot(way.xy);
        const side = d.x.mul(way.y).sub(d.y.mul(way.x));
        const far = length(d);
        const disc = far.sub(box.z);
        const strip = max(side.abs().sub(box.z), ahead.abs().sub(box.w));
        const fan = max(disc, atan(side, ahead).abs().sub(box.w).mul(far));
        const gap = way.z.lessThan(0.5).select(disc, way.z.lessThan(1.5).select(strip, fan)).add(grit.mul(0.05));
        const inside = sstep(0.03, -0.05, gap);
        const run = way.z
          .lessThan(0.5)
          .select(far.div(box.z), way.z.lessThan(1.5).select(ahead.div(box.w).mul(0.5).add(0.5), far.div(box.z)));
        const flow = mix(run, run.oneMinus(), way.w);
        // ripples chase each other faster as the blow comes near, and the lit front meets the edge with it
        const beat = run.mul(9).add(this.time.mul(mix(float(-3), float(3), way.w)).mul(state.x.mul(1.6).add(0.7)));
        const ripple = smoothstep(0.72, 1, beat.add(rough.mul(1.6)).sin()).mul(grit.mul(0.4).add(0.6));
        const front = sstep(0.05, 0, flow.sub(state.x).abs()).mul(0.8);
        const rim = sstep(0.15, 0.02, gap.add(0.12).abs())
          .mul(rough.mul(0.8).add(0.9).clamp(0.45, 1.2))
          .mul(state.x.mul(0.7).add(0.65));
        const light = ripple.mul(0.24).add(front.mul(0.35)).mul(inside).add(rim);
        sum.addAssign(vec4(vec3(0.13, 0.5, 0.53).mul(light).mul(state.y), inside.mul(state.y)));
      });
    return sum.min(vec4(1.4, 1.4, 1.4, 1));
  }

  /** The dark water in the rift and the whale's silhouette. */
  private under(p: V2, rough: F, grit: F): T.Node<'vec4'> {
    const { rift, riftWay, shade } = this;
    const local = (from: T.Node<'vec2'>): V2 => {
      const d = p.sub(from);
      return vec2(d.dot(riftWay), d.x.mul(riftWay.y).sub(d.y.mul(riftWay.x)));
    };
    const q = local(rift.xy);
    // a torn mouth: long across the lane, never a clean circle
    const hole = length(vec2(q.x.div(rift.z.mul(0.72)), q.y.div(rift.z)))
      .add(rough.mul(0.3))
      .add(grit.mul(0.05));
    const open = sstep(1, 0.86, hole.div(rift.w.max(0.01))).mul(smoothstep(0.02, 0.2, rift.w));
    const lip = sstep(0.2, 0, hole.div(rift.w.max(0.01)).sub(1).abs()).mul(smoothstep(0.02, 0.2, rift.w));
    const swirl = snoise(vec3(q.mul(0.7), this.time.mul(1.2)));
    const w = local(shade.xy);
    const u = w.x.div(shade.z.mul(0.5));
    const v = w.y.div(shade.z);
    const body = v.abs().sub(sstep(1.05, 0.1, u.abs()).mul(0.19).mul(u.mul(0.35).add(1)));
    const fins = max(v.abs().sub(0.36), u.sub(0.2).add(v.abs().mul(0.9)).abs().sub(0.13));
    const fluke = max(v.abs().sub(0.25), u.add(1.02).add(v.abs().mul(0.5)).abs().sub(0.1));
    const shape = body.min(fins).min(fluke);
    const dark = sstep(0.12, -0.12, shape.add(rough.mul(0.07))).mul(shade.w);
    const abyss = mix(vec3(0.002, 0.012, 0.02), vec3(0.004, 0.035, 0.045), swirl.mul(0.5).add(0.4));
    const c = abyss
      .mul(open)
      .add(vec3(0.34, 0.42, 0.42).mul(lip).mul(grit.mul(0.4).add(0.6)).mul(0.8))
      .toVar();
    const gleam = sstep(0.09, 0, shape.abs()).mul(shade.w).mul(grit.mul(0.4).add(0.6)).mul(0.16);
    c.assign(c.mul(dark.mul(0.9).oneMinus()).add(vec3(0.25, 0.9, 0.95).mul(gleam)));
    return vec4(c, max(open.mul(0.96), max(lip.mul(0.7), dark.mul(0.94))));
  }
}
