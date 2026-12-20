// The burning ground under the mountain lord, in one draw. The heat field remembers where the fire has been, so the
// cracks glow, crust over and turn to ash where they are. Only the thin burn line at the aura's reach follows him, and
// it eats into noise fixed to the world. Spell warnings heat the same rock from inside their exact outline.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import {
  Fn,
  float,
  If,
  length,
  max,
  min,
  mix,
  positionGeometry,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { FLAME_AURA } from '../data/caldera.ts';
import { GU } from '../render/uniforms.ts';
import { cornerHeight } from '../world/corner-tex.ts';
import { blaze } from './caldera-ink.ts';
import { HEAT_CELL, HEAT_EDGE, type HeatField } from './heat-field.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
/** Metres the ground mesh covers; under the field's window, so no old heat shows twice. */
const SPAN = 38;

/** A warning in metres round the lord, turned with the cast: centre, half length (0 = a disc), reach, time and fade. */
class Zone {
  readonly box = uniform(new T.Vector4());
  readonly state = uniform(new T.Vector2());
  /** `half` 0 draws a disc of radius `reach`; else a strip `reach` to each side and `half` along z. */
  set(x: number, z: number, reach: number, half: number): void {
    this.box.value.set(x, z, reach, half);
  }
  /** `ready` 0..1 counts down to the hit; `show` fades it in and out. */
  tell(ready: number, show: number): void {
    this.state.value.set(T.MathUtils.clamp(ready, 0, 1), T.MathUtils.clamp(show, 0, 1));
  }
}

export class Scorch {
  readonly mesh: T.Mesh;
  readonly zones = [new Zone(), new Zone(), new Zone()] as const;
  private readonly map: T.DataTexture;
  private readonly corner = uniform(new T.Vector2());
  private readonly lord = uniform(new T.Vector2());
  private readonly turn = uniform(new T.Vector2(1, 0));
  private readonly aura = uniform(0);
  private readonly time: F;

  constructor(field: HeatField, time: F) {
    this.time = time;
    this.map = new T.DataTexture(field.bytes, HEAT_EDGE, HEAT_EDGE, T.RGBAFormat);
    this.map.wrapS = this.map.wrapT = T.RepeatWrapping;
    this.map.magFilter = this.map.minFilter = T.LinearFilter;
    const geo = new T.PlaneGeometry(SPAN, SPAN, SPAN, SPAN).rotateX(-Math.PI / 2);
    this.mesh = new T.Mesh(geo, this.material());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** The lord stands at (x, z) facing `yaw`; `aura` 0..1 is how strongly his circle burns. */
  place(x: number, z: number, yaw: number, aura: number): void {
    this.corner.value.set(Math.round(x), Math.round(z));
    this.lord.value.set(x, z);
    this.turn.value.set(Math.cos(yaw), Math.sin(yaw));
    this.aura.value = aura;
    this.map.needsUpdate = true;
  }

  private material(): T.MeshBasicNodeMaterial {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    m.blending = T.CustomBlending;
    m.blendSrc = T.OneFactor;
    m.blendDst = T.OneMinusSrcAlphaFactor;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -3;
    const at = positionGeometry.xz.add(this.corner);
    m.positionNode = vec3(at.x, cornerHeight(at).add(0.035), at.y);
    m.colorNode = this.surface(at.toVarying());
    return m;
  }

  private surface(p: V2): T.Node<'vec4'> {
    return Fn(() => {
      const out = vec4(0).toVar();
      const rough = fbm(vec3(p.mul(0.62), 0));
      const grit = snoise(vec3(p.mul(3.4), 4));
      const q = p.add(vec2(rough.mul(0.75), rough.mul(-0.6)).add(grit.mul(0.07)));
      const burnt = texture(this.map, q.div(HEAT_EDGE * HEAT_CELL)).level(float(0));
      const zone = this.warnings(p, rough, grit).toVar();
      // the line where fresh ground catches: the aura's reach, frayed by noise that stays in the world
      const gap = length(p.sub(this.lord)).sub(FLAME_AURA.radius).add(rough.mul(0.8)).add(grit.mul(0.16));
      const line = smoothstep(-0.42, -0.06, gap)
        .mul(sstep(0.1, 0, gap))
        .mul(this.aura);
      If(burnt.y.add(line).add(zone.y).greaterThan(0.012), () => {
        out.assign(this.rock(p, rough, grit, burnt, line, zone));
      });
      return out;
    })();
  }

  /** x: warmth a warning gives the cracks, y: cover, z: its outline. */
  private warnings(p: V2, rough: F, grit: F): T.Node<'vec3'> {
    const fray = rough.mul(0.1).add(grit.mul(0.05));
    const d = p.sub(this.lord);
    const local = vec2(d.x.mul(this.turn.x).sub(d.y.mul(this.turn.y)), d.x.mul(this.turn.y).add(d.y.mul(this.turn.x)));
    const sum = vec3(0).toVar();
    for (const { box, state } of this.zones) {
      const c = local.sub(box.xy);
      const disc = length(c).sub(box.z);
      const strip = max(c.x.abs().sub(box.z), c.y.abs().sub(box.w));
      const long = box.w.greaterThan(0);
      const gap = long.select(strip, disc).add(fray);
      const inside = sstep(0.02, -0.08, gap).mul(state.y);
      // heat runs out from the source and meets the outline as the blow lands
      const run = long.select(c.y.div(box.w.max(0.01)).mul(0.5).add(0.5), length(c).div(box.z.max(0.01)));
      const front = run.sub(state.x).add(rough.mul(0.16));
      const lit = sstep(0.06, -0.1, front);
      const crest = sstep(0.09, 0, front.abs());
      const rim = sstep(0.12, 0.01, gap.add(0.12).abs());
      sum.addAssign(
        vec3(lit.mul(state.x.mul(0.5).add(0.24)).add(crest.mul(0.4)).mul(inside), inside, rim.mul(state.y)),
      );
    }
    return min(sum, vec3(1.2, 1, 1));
  }

  // A few wide cracks carry the heat and finer ones branch off them, both in patches, so no two metres look alike.
  private rock(p: V2, rough: F, grit: F, burnt: T.Node<'vec4'>, line: F, zone: T.Node<'vec3'>): T.Node<'vec4'> {
    const { x: heat, y: char, z: melt } = burnt;
    const flow = fbm(vec3(p.mul(0.8).add(vec2(rough, rough.negate())), this.time.mul(0.3)));
    const patch = smoothstep(-0.45, 0.6, snoise(vec3(p.mul(0.31), this.time.mul(0.07))));
    const wide = voronoiEdge(
      p
        .mul(0.36)
        .add(vec2(rough, rough.mul(-0.7)).mul(0.62))
        .add(grit.mul(0.035)),
    );
    const thin = voronoiEdge(p.mul(1.15).add(vec2(grit.mul(0.12), rough.mul(0.8))));
    const warm = max(heat.mul(patch.mul(0.65).add(0.35)), zone.x);
    const seam = this.seams(wide, thin, warm, patch);
    const pool = smoothstep(0.3, 0.62, melt.add(flow.mul(0.3)).add(grit.mul(0.08)).sub(wide.mul(0.3)));
    // crust floats on the melt in darker rafts, torn open by the flow
    const raft = smoothstep(0.02, 0.3, thin.add(flow.mul(0.34)));
    const lava = melt.mul(0.52).add(flow.mul(0.5)).add(0.2).sub(raft.mul(0.42));
    const k = seam.mul(warm).mul(flow.mul(0.6).add(0.85));
    const halo = vec3(0.3, 0.026, 0.002)
      .mul(warm.mul(warm))
      .mul(sstep(0.3, 0, wide).mul(0.5).add(0.1));
    const glow = blaze(k)
      .mul(smoothstep(0.05, 0.3, k))
      .add(halo);
    const ember = line.mul(smoothstep(-0.1, 0.65, snoise(vec3(p.mul(0.7), this.time.mul(0.35))).add(grit.mul(0.3))));
    const rim = zone.z.mul(flow.mul(0.9).add(0.55)).clamp(0, 1);
    const hot = mix(glow, blaze(lava).mul(0.85), pool)
      .add(blaze(ember.mul(0.78)).mul(ember))
      .add(blaze(rim.mul(0.72)).mul(rim));
    const burn = smoothstep(0.04, 0.5, char.add(rough.mul(0.3)).add(grit.mul(0.1)));
    const cover = burn
      .mul(rough.mul(0.75).add(0.62).clamp(0.22, 0.88))
      .max(zone.y.mul(0.3))
      .max(ember.mul(0.6))
      .max(pool);
    return vec4(this.ash(p, grit, rough, wide).mul(cover).add(hot), cover);
  }

  /** 0..1 glow of the cracks: trunks first, then branches close to them or where the ground is hottest. */
  private seams(wide: F, thin: F, warm: F, patch: F): F {
    const trunk = sstep(1, 0, wide.div(warm.mul(0.05).mul(patch.add(0.5)).add(0.006)));
    const near = sstep(0.26, 0.02, wide)
      .mul(patch)
      .add(smoothstep(0.7, 1.1, warm).mul(0.7))
      .min(1);
    const branch = sstep(1, 0, thin.div(warm.mul(0.07).add(0.008)));
    return max(trunk, branch.mul(near).mul(0.8));
  }

  /** Cinders: light falls across them, cracks stay dark. */
  private ash(p: V2, grit: F, rough: F, wide: F): T.Node<'vec3'> {
    const tilt = snoise(vec3(p.mul(3.4).add(vec2(0.16, 0.11)), 4)).sub(grit);
    const stone = smoothstep(0, 0.05, wide).mul(0.4).add(0.6).add(tilt.mul(1.2)).add(rough.mul(0.35)).max(0.15);
    return vec3(0.046, 0.037, 0.032)
      .mul(stone)
      .mul(mix(float(1), float(0.3), GU.uNight));
  }
}
