// The advancing edge and the scorched ground use the spell family's shared shader.

import { type FxIn, fbm, snoise } from '@wc3dev/render';
import { abs, exp, float, fract, mix, positionGeometry, smoothstep, step, vec3, vec4 } from 'three/tsl';
import type * as T from 'three/webgpu';
import { WAVE } from '../data/awakening.ts';

// The travelling outer edge is driven by the same distance clock as the combat step.
// Coordinates inside the scar stay put as the fire chills and the permafrost whitens.
export function bed({ t, seed }: FxIn): T.Node<'vec4'> {
  const p = positionGeometry.xz;
  const d = p.length();
  const cold = step(1.5, seed);
  const id = fract(seed);
  const warp = fbm(vec3(p.mul(5.8), id.mul(5)));
  const grit = snoise(vec3(p.mul(46), id));
  const chips = fbm(vec3(p.mul(19), id.mul(3))).add(grit.mul(0.125));
  const age = t.sub(
    d
      .mul(0.21)
      .sub(0.01)
      .mul(float(1).sub(cold.mul(0.12))),
  );
  const after = smoothstep(-0.025, 0.012, age.add(chips.mul(0.026)));
  const lip = exp(age.abs().mul(-24));
  const raw = d.add(chips.mul(0.134)).add(warp.mul(0.21));
  const cov = smoothstep(0.58, 0.99, raw)
    .oneMinus()
    .mul(after)
    .mul(smoothstep(0.37, 0.76, t).oneMinus());
  const strata = abs(warp.add(chips.mul(0.134)));
  const fracture = exp(strata.mul(-37)).add(exp(chips.abs().mul(-53)).mul(0.42));
  const cut = exp(
    abs(p.x.add(warp.mul(0.054)).add(grit.mul(0.009)))
      .mul(52)
      .negate(),
  );
  const line = mix(fracture, fracture.mul(0.58).add(cut.mul(1.5)), cold);
  const inner = exp(d.mul(-3.9));
  const heat = line
    .mul(0.92)
    .add(lip.mul(warp.mul(0.64).add(0.27)))
    .add(inner.mul(0.53))
    .clamp(0, 1.74);
  const hot = vec3(3.64, 0.216, 0.004)
    .mul(heat)
    .add(vec3(2.17, 1.13, 0.13).mul(heat.pow(3)));
  const blue = vec3(0.014, 0.32, 0.69)
    .mul(heat)
    .add(vec3(0.41, 1.33, 1.9).mul(heat.pow(2)));
  const bedColor = mix(vec3(0.036, 0.019, 0.015), vec3(0.018, 0.079, 0.178), cold).mul(chips.add(0.61).max(0.04));
  const light = mix(hot, blue, cold).mul(smoothstep(0.1, 0.65, t).oneMinus());
  return vec4(bedColor.add(light).mul(cov), cov.mul(0.88));
}
// Volumetric-looking wisps, using noise sampled at different depths through the burst.
export function vapor({ t, seed }: FxIn): T.Node<'vec4'> {
  const q = positionGeometry.xz;
  const cold = step(1.99, seed);
  const soot = step(0.99, seed).sub(cold);
  const a = fract(seed).mul(13.3);
  const pan = q.mul(1.86).sub(t.mul(0.37));
  const f = fbm(vec3(pan, a.add(t.mul(1.36))));
  const g = fbm(vec3(pan.mul(2.85).add(f.mul(0.8)), a.sub(t)));
  const smoke = f.add(g.mul(0.53));
  const edge = q.length().add(smoke.mul(0.34));
  const envelope = smoothstep(0.22, 0.95, edge)
    .oneMinus()
    .mul(smoothstep(0.78, 1, q.length()).oneMinus());
  const life = smoothstep(0, 0.11, t).mul(smoothstep(0.24, 1, t).oneMinus());
  const density = smoke.add(0.47).max(0.025).mul(life).mul(envelope);
  const hot = density.mul(smoothstep(0.06, 0.68, t).oneMinus());
  const ash = vec3(0.09, 0.061, 0.049).mul(smoke.add(0.67).max(0.1));
  const lava = vec3(3.24, 0.36, 0.018)
    .mul(hot.pow(2))
    .add(vec3(2.18, 1.34, 0.18).mul(hot.pow(4)));
  const ice = vec3(0.045, 0.168, 0.45)
    .mul(density)
    .add(vec3(0.17, 0.3, 0.55).mul(density.pow(2)));
  const dye = mix(ash.mul(density).add(lava.mul(soot.oneMinus())), ice, cold);
  return vec4(dye, density.mul(mix(0.74, 0.33, cold)).min(0.72));
}
export function reaper({ t, seed }: FxIn): T.Node<'vec4'> {
  const p = positionGeometry;
  const r = p.xz.length();
  const k = p.x.div(r.max(0.03)).clamp(-Math.sin(WAVE.half), Math.sin(WAVE.half));
  const alpha = smoothstep(0.51, Math.sin(WAVE.half), k.abs()).oneMinus();
  const strength = alpha.sqrt();
  const offset = float(1).sub(r);
  const turbulence = fbm(vec3(k.mul(7.4).add(t.mul(2)), r.mul(11).sub(t.mul(4)), seed));
  const thread = snoise(vec3(k.mul(5), r.mul(63).add(turbulence.mul(2.8)), seed.add(t.mul(3.4))));
  const burn = turbulence.mul(0.69).add(thread.mul(0.24));
  const width = alpha.mul(0.32).add(0.052);
  const h = offset.div(width).add(burn.mul(0.57));
  const front = smoothstep(-0.013, 0.011, offset);
  const env = smoothstep(0.57, 1.15, h).oneMinus().mul(front).mul(strength);
  const fade = smoothstep(0.41, 0.98, t).oneMinus();
  const core = exp(abs(offset.sub(0.015).add(thread.mul(0.0018))).mul(-125)).mul(strength);
  const seam = exp(abs(h.sub(0.75)).mul(-13));
  const slash = exp(offset.abs().mul(-19)).mul(0.78);
  const plasma = exp(abs(burn.add(offset.mul(1.3)).sub(0.24)).mul(-11)).mul(0.28);
  const mask = env.mul(fade);
  const color = vec3(0.017, 0.001, 0.009).add(vec3(2.91, 0.006, 0.047).mul(plasma.add(seam.mul(0.45)).add(slash)));
  const hot = vec3(7.5, 1.97, 0.77).mul(core).mul(fade);
  return vec4(color.mul(mask).add(hot), mask.mul(0.975));
}
