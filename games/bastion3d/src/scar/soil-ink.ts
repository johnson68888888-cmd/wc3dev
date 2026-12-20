// The look of ground a boss has broken: tilted plates of earth, cracks holding light, liquid standing in the low parts.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import { Fn, float, If, length, max, min, mix, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import type { SoilDef } from '../data/scars.ts';
import { fieldAt } from '../fx/ground-sheet.ts';
import { GU } from '../render/uniforms.ts';
import { seep } from './ink.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
type V3 = T.Node<'vec3'>;
/** Shared noise of one ground point: broad, fine and slowly moving. */
type Grain = { p: V2; rough: F; grit: F };

/** A warning: centre, reach and half length (0 = a disc); facing; inner radius, progress to the blow, strength. */
export class Zone {
  readonly box = uniform(new T.Vector4());
  readonly turn = uniform(new T.Vector2(1, 0));
  readonly state = uniform(new T.Vector3());
}

/** x: how far the coming blow has cracked each spot open, y: cover, z: the outline. */
function warnings({ p, rough, grit }: Grain, zones: readonly Zone[], time: F): V3 {
  const fray = rough.mul(0.1).add(grit.mul(0.05));
  const eaten = smoothstep(-0.5, 0.35, snoise(vec3(p.mul(0.9), time.mul(0.5))));
  const sum = vec3(0).toVar();
  for (const { box, turn, state } of zones) {
    const d = p.sub(box.xy);
    const c = vec2(d.x.mul(turn.x).sub(d.y.mul(turn.y)), d.x.mul(turn.y).add(d.y.mul(turn.x)));
    const far = length(c);
    const ring = max(far.sub(box.z), state.x.sub(far));
    const strip = max(c.x.abs().sub(box.z), c.y.abs().sub(box.w));
    const long = box.w.greaterThan(0);
    const gap = long.select(strip, ring).add(fray);
    const inside = sstep(0.02, -0.08, gap).mul(state.z);
    const run = long.select(
      c.y.div(box.w.max(0.01)).mul(0.5).add(0.5),
      far.sub(state.x).div(box.z.sub(state.x).max(0.01)),
    );
    // the break runs out from under the caster and reaches the outline as the blow lands
    const open = sstep(0.1, -0.5, run.sub(state.y.mul(1.2)).add(rough.mul(0.22)));
    const rim = sstep(0.15, 0, gap.add(grit.mul(0.05)).add(0.12).abs());
    sum.addAssign(
      vec3(open.mul(state.y.mul(0.6).add(0.4)).mul(inside), inside, rim.mul(eaten.mul(0.72).add(0.28)).mul(state.z)),
    );
  }
  return min(sum, vec3(1, 1, 1));
}

/** Dry plates: light falls across their broken faces, each a little different in tone. */
function crust({ p, rough, grit }: Grain, earth: V3, wide: F, thin: F): V3 {
  const slope = snoise(vec3(p.mul(3.4).add(vec2(0.16, 0.11)), 4)).sub(grit);
  const lip = smoothstep(0, 0.07, wide).mul(0.35).add(0.65);
  const fleck = smoothstep(0, 0.12, thin).mul(0.3).add(0.7);
  const tone = snoise(vec3(p.mul(0.8), 11))
    .mul(0.22)
    .add(1);
  return earth.mul(lip.mul(fleck).mul(tone).add(slope.mul(1.3)).add(rough.mul(0.35)).max(0.2));
}

/** Standing liquid: nearly black where deep, with a low sun broken up on slow ripples. */
function liquid({ p, rough }: Grain, wet: V3, flow: F, time: F): V3 {
  const t = time.mul(0.25);
  const at = p.mul(1.9).add(vec2(flow, rough).mul(0.5));
  const h = snoise(vec3(at, t));
  const dx = snoise(vec3(at.add(vec2(0.09, 0)), t)).sub(h);
  const dz = snoise(vec3(at.add(vec2(0, 0.09)), t)).sub(h);
  const face = dx.mul(0.8).add(dz.mul(0.6));
  const sheen = smoothstep(0.07, 0.17, face).mul(smoothstep(-0.1, 0.5, flow.add(0.15)));
  const body = wet.mul(flow.mul(0.6).add(0.85).add(face.mul(1.5)).max(0.3));
  return body.add(wet.add(0.12).mul(sheen).mul(0.6));
}

/** Premultiplied colour of the sheet at world xz, from the field's marks (`map`), the live warnings and `burst`,
 *  the light of a blow landing now. */
export function soilInk(
  def: SoilDef,
  map: T.DataTexture,
  zones: readonly Zone[],
  time: F,
  burst: F,
): (p: V2) => T.Node<'vec4'> {
  const [earth, glow, wet, warn, flare] = [def.earth, def.glow, def.wet, def.warn, def.flare].map((c) =>
    uniform(new T.Vector3(...c)),
  );

  // Wide cracks between the plates hold the light; fine ones only darken.
  const ground = (g: Grain, scar: T.Node<'vec4'>, zone: V3): T.Node<'vec4'> => {
    const { p, rough, grit } = g;
    const { x: heat, y: char, z: melt } = scar;
    const flow = fbm(vec3(p.mul(0.9).add(vec2(rough, rough.negate())), time.mul(0.14)));
    const patch = smoothstep(-0.35, 0.55, snoise(vec3(p.mul(0.37), 7)));
    const bent = p.add(vec2(rough, rough.mul(-0.8)).mul(0.9)).add(grit.mul(0.05));
    const wide = voronoiEdge(bent.mul(0.52));
    const thin = voronoiEdge(p.mul(1.7).add(vec2(grit.mul(0.14), rough.mul(1.1))));
    const broken = max(char, zone.x);
    const trunk = sstep(1, 0.25, wide.div(broken.mul(patch.mul(0.075).add(0.02)).add(0.004)));
    const branch = sstep(1, 0.2, thin.div(broken.mul(0.06).add(0.004))).mul(sstep(0.3, 0.05, wide).max(patch));
    const warm = max(heat, zone.x.mul(0.75));
    const cut = max(trunk, branch.mul(0.75));
    const cover = smoothstep(0.03, 0.42, char.add(rough.mul(0.34)).add(grit.mul(0.12)))
      .mul(rough.mul(0.5).add(0.72).clamp(0.35, 0.9))
      .max(zone.y.mul(zone.x.mul(0.45).add(0.36)))
      .max(cut.mul(smoothstep(0.02, 0.3, broken)))
      .max(zone.z.mul(0.72));
    const pool = smoothstep(0.34, 0.5, melt.add(flow.mul(0.32)).add(grit.mul(0.05)).sub(wide.mul(0.5)));
    const dry = crust(g, earth, wide, thin).mul(cut.mul(0.82).oneMinus());
    const body = mix(dry, liquid(g, wet, flow, time), pool).mul(mix(float(1), float(0.3), GU.uNight));
    const alpha = max(cover, pool.mul(0.94));
    // light stands in some stretches of a crack and has drained from others
    const lit = trunk.mul(warm).mul(flow.mul(0.8).add(patch.mul(0.65)).add(0.28).max(0));
    const rim = zone.z.mul(flow.mul(0.6).add(0.62)).clamp(0, 0.85);
    const light = seep(mix(glow, warn, zone.x), lit)
      .mul(smoothstep(0.03, 0.3, lit))
      .mul(pool.mul(0.6).oneMinus())
      .add(glow.mul(sstep(0.24, 0, wide).mul(warm.mul(warm)).mul(0.1)))
      .add(seep(warn, rim).mul(rim));
    // the instant of the blow: light stands in every fresh crack and spills over its lips
    const fresh = smoothstep(0.45, 0.9, heat).mul(burst);
    const spill = sstep(0.3, 0, wide).pow(2).mul(0.16).mul(flow.add(0.75).max(0));
    const blaze = flare.mul(trunk.mul(flow.mul(0.6).add(0.75).max(0.15)).add(branch.mul(0.3)).add(spill)).mul(fresh);
    return vec4(body.mul(alpha).add(light).add(blaze), alpha);
  };

  return (p: V2): T.Node<'vec4'> =>
    Fn(() => {
      const out = vec4(0).toVar();
      const g = { p, rough: fbm(vec3(p.mul(0.62), 0)), grit: snoise(vec3(p.mul(3.4), 4)) };
      const scar = fieldAt(map, p.add(vec2(g.rough.mul(0.8), g.rough.mul(-0.7)).add(g.grit.mul(0.1))));
      const zone = warnings(g, zones, time).toVar();
      If(scar.y.add(zone.y).greaterThan(0.012), () => {
        out.assign(ground(g, scar, zone));
      });
      return out;
    })();
}
