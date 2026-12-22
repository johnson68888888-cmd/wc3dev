// What the Thornwood actors leave in the forest floor, kept in world cells: x is force (a fresh blow; where the crowned
// stag strikes hardest, blood wells up and soaks away), y the soil it heaves up over the roots, z venom lying on top.
// Nothing here gives light: it is earth, blood and slime.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { Fn, float, If, max, mix, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { fieldAt, fieldMap, groundSheet } from '../fx/ground-sheet.ts';
import { HeatField } from '../fx/heat-field.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
/** Seconds for force, churn and venom to fall to a third. */
const FADE = [1.8, 16, 7] as const;
/** Metres of ground drawn round the focus; under the field's window. */
const SPAN = 38;

/** Roots just under the skin of the soil: ridges that meander, fork and break off, and never close into cells. */
function roots(p: V2, rough: F): F {
  const warp = vec2(rough, rough.negate());
  const trunk = snoise(vec3(p.mul(0.42).add(warp.mul(0.35)), 5)).abs();
  const twig = snoise(vec3(p.mul(1.25).add(warp.mul(0.6)), 9)).abs();
  const gaps = smoothstep(-0.35, 0.25, snoise(vec3(p.mul(0.5), 21)));
  return max(sstep(0.2, 0, trunk).mul(gaps), sstep(0.24, 0, twig).mul(0.5).mul(gaps.mul(0.6).add(0.4)));
}

export class WoodlandGround {
  readonly field = new HeatField(FADE);
  readonly mesh: T.Mesh;
  private readonly map: T.DataTexture;
  private readonly corner = uniform(new T.Vector2());
  private readonly time: F;

  constructor(time: F) {
    this.time = time;
    this.map = fieldMap(this.field);
    this.mesh = groundSheet(SPAN, this.corner, (p) => this.surface(p));
  }

  /** Keep the window on the ground in view; marks outside it are dropped, the rest stay where they were made. */
  centre(x: number, z: number): void {
    this.field.centre(x, z);
    this.corner.value.set(Math.round(x), Math.round(z));
  }

  step(dt: number): void {
    if (dt > 0) this.field.cool(dt);
    this.map.needsUpdate = true;
  }

  /** A blow of `force` 0..1 about `r` metres wide with a torn, lobed edge; above about 0.6 it bares the roots and
   *  bleeds. */
  strike(x: number, z: number, r: number, force: number, gain = 1): void {
    this.field.ring(x, z, 0, r * 0.7, force, 0, gain);
    const k = Math.round(x * 3) * 31 + Math.round(z * 3);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + dice(i, k) * 0.7;
      const at = r * (0.55 + 0.4 * dice(i, k + 1));
      const lobe = r * (0.18 + 0.3 * dice(i, k + 2));
      this.field.ring(
        x + Math.cos(a) * at,
        z + Math.sin(a) * at,
        0,
        lobe,
        force * (0.7 + 0.3 * dice(i, k + 3)),
        0,
        gain,
      );
    }
  }

  /** Fresh blood pressed out of the soil `r` metres round a spot: how a cast marks the edge of what it will hit. */
  bleed(x: number, z: number, r: number, force: number): void {
    this.field.ring(x, z, 0, r, force, 0, 1);
  }

  /** Venom (or any liquid) soaked into a disc. */
  soak(x: number, z: number, r: number, wet: number, gain = 1): void {
    this.field.ring(x, z, 0, r, 0, wet, gain);
  }

  private surface(p: V2): T.Node<'vec4'> {
    return Fn(() => {
      const out = vec4(0).toVar();
      const rough = fbm(vec3(p.mul(0.7), 3));
      const grit = snoise(vec3(p.mul(4.1), 7));
      const q = p.add(vec2(rough.mul(0.5), rough.mul(-0.45)).add(grit.mul(0.05)));
      const mark = fieldAt(this.map, q);
      If(mark.y.add(mark.z).greaterThan(0.01), () => {
        out.assign(this.soil(p, rough, grit, mark));
      });
      return out;
    })();
  }

  /** Sky caught on the sunward side of slow ripples: soft broken patches, never lines. */
  private sheen(p: V2): F {
    const at = this.time.mul(0.12);
    const slope = snoise(vec3(p.mul(2.3), at)).sub(snoise(vec3(p.mul(2.3).add(vec2(0.2, 0.17)), at)));
    return smoothstep(0.15, 0.42, slope);
  }

  private soil(p: V2, rough: F, grit: F, mark: T.Node<'vec4'>): T.Node<'vec4'> {
    const { x: force, y: churn, z: venom } = mark;
    const night = mix(float(1), float(0.35), GU.uNight);
    // relief: the same roots sampled a little towards the sun give a lit and a shaded flank
    const bare = smoothstep(0.3, 0.75, churn.add(rough.mul(0.15)));
    const ridge = roots(p, rough).toVar();
    const flank = ridge.sub(roots(p.add(vec2(0.07, 0.06)), rough)).mul(bare);
    const lump = snoise(vec3(p.mul(2.2), 13));
    const soil = vec3(0.075, 0.053, 0.036)
      .mul(grit.mul(0.22).add(lump.mul(0.22)).add(0.9))
      .mul(flank.mul(1.7).add(1).clamp(0.25, 1.9));
    // blood wells up along the roots and stands in a few hollows; it shines while fresh and leaves the soil stained
    const hollow = smoothstep(0.12, 0.42, snoise(vec3(p.mul(0.62), 31)).add(rough.mul(0.3)));
    const low = max(ridge.mul(1.15), hollow);
    const wet = max(smoothstep(0.42, 0.8, force).mul(smoothstep(0.3, 0.62, low)), smoothstep(0.86, 0.97, force));
    const stain = smoothstep(0.6, 1, churn)
      .mul(smoothstep(0, 0.6, low))
      .mul(0.75);
    // blood just welled up is red; it darkens within a second
    const fresh = smoothstep(0.82, 0.98, force);
    const blood = mix(vec3(0.046, 0.0016, 0.0024), vec3(0.24, 0.005, 0.01), fresh)
      .mul(lump.mul(0.3).add(0.9))
      .add(vec3(0.2, 0.13, 0.13).mul(this.sheen(p)));
    const earth = mix(mix(soil, vec3(0.036, 0.012, 0.01), stain), blood, wet);
    const cover = max(smoothstep(0.03, 0.45, churn.add(rough.mul(0.18)).add(grit.mul(0.06))).mul(0.8), wet.mul(0.95));
    const slime = this.slime(
      p,
      venom.add(
        rough
          .mul(0.16)
          .add(lump.mul(0.07))
          .mul(smoothstep(0, 0.12, venom)),
      ),
    );
    const ink = mix(earth.mul(cover), slime.xyz.mul(slime.w), slime.w);
    return vec4(ink.mul(night), max(cover, slime.w));
  }

  /**
   * Venom of thickness `v`: a raised lip, a dark glassy middle with slow bubbles, and a dry crust where it drew back.
   */
  private slime(p: V2, v: F): T.Node<'vec4'> {
    const pool = smoothstep(0.2, 0.27, v);
    const deep = smoothstep(0.24, 0.6, v);
    const crust = smoothstep(0.03, 0.16, v).mul(0.45);
    const roll = snoise(vec3(p.mul(1.9), this.time.mul(0.22)));
    const bead = snoise(vec3(p.mul(6.5), this.time.mul(0.35)));
    const lip = smoothstep(0.2, 0.26, v).mul(sstep(0.4, 0.27, v));
    const gloss = this.sheen(p.mul(1.7).add(roll.mul(0.12)))
      .mul(deep)
      .mul(0.3)
      .add(lip.mul(roll.mul(0.5).add(0.5)).mul(0.035));
    const bubble = sstep(0.09, 0, bead.sub(0.62).abs()).mul(deep).mul(0.05);
    const wet = mix(vec3(0.034, 0.012, 0.045), vec3(0.021, 0.006, 0.031), deep)
      .add(vec3(0.62, 0.58, 0.72).mul(gloss))
      .add(vec3(0.5, 0.2, 0.7).mul(bubble));
    return vec4(mix(vec3(0.026, 0.018, 0.026), wet, pool), max(crust, pool.mul(deep.mul(0.24).add(0.71))));
  }
}
