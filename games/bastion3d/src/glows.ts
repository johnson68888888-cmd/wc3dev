// The game's additive instanced effects as one glowFamily: skill streaks and discs, the frost knight's ice glows and
// the order marker share one shader program (one pipeline instead of ten).
import { type FxIn, glowFamily, uRgb } from '@wc3dev/render';
import { abs, atan, clamp, exp, float, fract, mix, positionGeometry, pow, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { UNIT_VIEW } from './data/view-units.ts';
import { frostNovaGlow, shardGlow, slashGlow, summonGlow } from './lich-ice-mats.ts';
import { burnGlow, meteorGlow, pierceGlow, pillarGlow, sunGlow } from './skill-mats.ts';

const MARK = UNIT_VIEW.marker;

/** Order marker on the unit disc: a ring closing in with four inward chevrons; seed ≥ 0.5 draws the attack colour. */
function markerGlow({ t, seed }: FxIn): THREE.Node<'vec3'> {
  const p = positionGeometry.xz;
  const r = p.length();
  const rr = mix(1, MARK.end, float(1).sub(pow(t.oneMinus(), 3)));
  const ring = exp(abs(r.sub(rr)).mul(-28));
  // four chevrons just outside the ring, their tips pointing at the centre
  const s = fract(
    atan(p.y, p.x)
      .div(Math.PI / 2)
      .add(0.5),
  ).sub(0.5);
  const chevron = exp(abs(r.sub(rr.add(0.12).add(abs(s).mul(0.5)))).mul(-36)).mul(step(abs(s), 0.16));
  const dot = exp(r.mul(-12)).mul(0.5);
  const fade = clamp(t.mul(-1).add(1), 0, 1).mul(clamp(t.mul(20), 0, 1));
  const col = mix(uRgb(MARK.move), uRgb(MARK.attack), step(0.5, seed));
  return col.mul(ring.add(chevron).add(dot).mul(fade));
}

/** Material factories for FxInstances, one per effect. */
export const GLOW = glowFamily({
  pierce: pierceGlow,
  meteor: meteorGlow,
  burn: burnGlow,
  pillar: pillarGlow,
  sun: sunGlow,
  nova: frostNovaGlow,
  shard: shardGlow,
  summon: summonGlow,
  slash: slashGlow,
  marker: markerGlow,
});
