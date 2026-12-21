// What the Thornwood actors leave in the forest floor, kept in world cells: x is force (a fresh blow, which glows
// blood red only where the crowned stag struck hardest), y the churned soil it leaves, z venom soaked into the ground.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import { Fn, float, If, max, mix, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { fieldAt, fieldMap, groundSheet } from '../fx/ground-sheet.ts';
import { HeatField } from '../fx/heat-field.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
/** Seconds for force, churn and venom to fall to a third. */
const FADE = [1.8, 16, 7] as const;
/** Metres of ground drawn round the focus; under the field's window. */
const SPAN = 38;

/** The stag's rot by strength 0..1: clotted maroon, blood red, and a small scarlet heart only near 1. */
export function rot(k: F): T.Node<'vec3'> {
  return mix(vec3(0.09, 0.004, 0.006), vec3(0.72, 0.03, 0.02), smoothstep(0.08, 0.55, k)).add(
    vec3(0.75, 0.16, 0.05).mul(smoothstep(0.62, 1, k)),
  );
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

  /** A blow of `force` 0..1 in a disc of radius `r`; above about 0.6 it splits the ground and bleeds rot. */
  strike(x: number, z: number, r: number, force: number, gain = 1): void {
    this.field.ring(x, z, 0, r, force, 0, gain);
  }

  /** Venom (or any liquid) soaked into a disc. */
  soak(x: number, z: number, r: number, wet: number): void {
    this.field.ring(x, z, 0, r, 0, wet, 1);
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

  private soil(p: V2, rough: F, grit: F, mark: T.Node<'vec4'>): T.Node<'vec4'> {
    const { x: force, y: churn, z: venom } = mark;
    const wide = voronoiEdge(p.mul(0.55).add(vec2(rough, rough.negate()).mul(0.5)).add(grit.mul(0.04)));
    const fine = voronoiEdge(p.mul(1.7).add(vec2(grit.mul(0.15), rough.mul(0.7))));
    // fissures only where the blow was hard enough, a few trunks with branches beside them
    const split = smoothstep(0.42, 0.85, churn.add(rough.mul(0.12)));
    const crack = max(sstep(0.05, 0, wide), sstep(0.035, 0, fine).mul(sstep(0.3, 0.05, wide))).mul(split);
    const bleed = smoothstep(0.55, 0.95, force).mul(crack).mul(rough.mul(0.4).add(0.8));
    const glow = rot(bleed.add(force.mul(0.25)))
      .mul(smoothstep(0.05, 0.3, bleed))
      .mul(1.4);
    const earth = vec3(0.07, 0.052, 0.036)
      .mul(grit.mul(0.25).add(rough.mul(0.2)).add(0.85))
      .mul(crack.mul(-0.75).add(1))
      .mul(mix(float(1), float(0.35), GU.uNight));
    const churnCover = smoothstep(0.03, 0.45, churn.add(rough.mul(0.18)).add(grit.mul(0.06))).mul(0.8);
    const pool = smoothstep(0.08, 0.5, venom.add(rough.mul(0.2)).add(grit.mul(0.05)));
    const sheen = sstep(0.5, 0, snoise(vec3(p.mul(2.3), this.time.mul(0.4))).abs()).mul(0.25);
    const venomInk = vec3(0.05, 0.012, 0.07).add(vec3(0.34, 0.05, 0.52).mul(sheen.add(GU.uNight.mul(0.18))));
    const ink = mix(earth, venomInk, pool).add(glow);
    const cover = max(churnCover, pool.mul(0.85)).max(smoothstep(0.02, 0.2, bleed));
    return vec4(ink.mul(cover), cover);
  }
}
