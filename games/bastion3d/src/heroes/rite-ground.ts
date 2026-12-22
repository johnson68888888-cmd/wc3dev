// What the heroes' casts leave on the ground: churned earth with embers in its cracks (heat, char) and hoarfrost.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import { Fn, float, If, max, mix, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { blaze } from '../caldera/caldera-ink.ts';
import { fieldAt, fieldMap, groundSheet } from '../fx/ground-sheet.ts';
import type { HeatField } from '../fx/heat-field.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
type V4 = T.Node<'vec4'>;
/** Metres of ground drawn; under the field's window. */
const SPAN = 38;

/** Broken cracks: a few wide trunks and finer twigs, with bare patches between. */
function cracks(p: V2, rough: F): F {
  const warp = vec2(rough, rough.negate()).mul(0.5);
  const trunk = snoise(vec3(p.mul(0.62).add(warp), 5)).abs();
  const twig = snoise(vec3(p.mul(1.9).add(warp), 9)).abs();
  const gaps = smoothstep(-0.3, 0.25, snoise(vec3(p.mul(0.45), 21)));
  return max(sstep(0.1, 0, trunk), sstep(0.13, 0, twig).mul(0.7).mul(gaps));
}

function surface(map: T.DataTexture, p: V2): V4 {
  return Fn(() => {
    const out = vec4(0).toVar();
    const rough = fbm(vec3(p.mul(0.7), 3));
    const grit = snoise(vec3(p.mul(4.1), 7));
    const mark = fieldAt(map, p.add(vec2(rough.mul(0.5), rough.mul(-0.45)).add(grit.mul(0.06))));
    If(mark.y.add(mark.z).greaterThan(0.01), () => {
      const night = mix(float(1), float(0.35), GU.uNight);
      const lump = snoise(vec3(p.mul(2.2), 13));
      const { x: heat, y: char, z: cold } = mark;
      const seam = cracks(p, rough).toVar();
      const earth = vec3(0.062, 0.044, 0.031)
        .mul(grit.mul(0.25).add(lump.mul(0.25)).add(0.95))
        .mul(seam.mul(-0.65).add(1))
        .mul(night);
      const soil = smoothstep(0.06, 0.5, char.add(rough.mul(0.2)).add(grit.mul(0.07))).mul(0.84);
      const ember = heat.mul(
        seam
          .mul(seam)
          .mul(0.8)
          .add(smoothstep(0.1, 0.6, rough).mul(0.2)),
      );
      const glow = blaze(ember)
        .mul(smoothstep(0.1, 0.5, ember))
        .mul(smoothstep(0.12, 0.4, heat));
      // hoarfrost: grainy white over dark clear ice that has split into plates, bare grass showing through at the rim
      const crystal = snoise(vec3(p.mul(11), 37))
        .mul(0.5)
        .add(snoise(vec3(p.mul(23), 41)).mul(0.5));
      const plate = sstep(0.055, 0, voronoiEdge(p.mul(0.62).add(vec2(rough, grit.mul(0.3)).mul(0.22))));
      const hoar = smoothstep(-0.25, 0.75, rough.add(crystal.mul(0.55)).add(lump.mul(0.2)));
      const rime = smoothstep(0.14, 0.62, cold.add(rough.mul(0.3)).add(crystal.mul(0.14)));
      const ice = mix(vec3(0.12, 0.2, 0.27), vec3(0.6, 0.71, 0.79), hoar)
        .add(vec3(0.2, 0.3, 0.36).mul(plate))
        .mul(mix(float(1), float(0.45), GU.uNight));
      const sheet = rime.mul(hoar.mul(0.4).add(plate.mul(0.2)).add(0.42)).min(0.92);
      out.assign(vec4(mix(earth.mul(soil).add(glow), ice.mul(sheet), sheet), max(soil, sheet)));
    });
    return out;
  })();
}

export class RiteGround {
  readonly mesh: T.Mesh;
  private readonly map: T.DataTexture;
  private readonly corner = uniform(new T.Vector2());

  constructor(field: HeatField) {
    this.map = fieldMap(field);
    this.mesh = groundSheet(SPAN, this.corner, (p) => surface(this.map, p));
  }

  centre(x: number, z: number): void {
    this.corner.value.set(Math.round(x), Math.round(z));
  }

  changed(): void {
    this.map.needsUpdate = true;
  }
}
