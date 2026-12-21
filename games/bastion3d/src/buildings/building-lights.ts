// Local cuts for gemstone facets and recessed windows, the stone tower's two cloth panels and the floating ice crown.
import {
  abs,
  cos,
  dot,
  float,
  length,
  max,
  mix,
  positionGeometry as p,
  positionLocal,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { STUDY_GEMS as G } from '../data/building-flow.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { PORT, TOWER_COURSE } from '../data/shots.ts';
import { GU } from '../render/uniforms.ts';

const t = GU.uTime;
type RGB = THREE.Node<'vec3'>;

function sapphire(base: RGB) {
  const q = p.sub(vec3(...G.crystal));
  const cut = length(q.mul(vec3(6.6, 4.55, 7.1)));
  const face = smoothstep(0.8, 1.12, cut).oneMinus();
  const blue = smoothstep(0.028, 0.19, base.b.sub(base.r));
  const glass = blue.mul(smoothstep(0.045, 0.19, base.g));
  const sweep = sin(q.y.mul(24).add(abs(q.x).mul(19)).sub(t.mul(3.4)))
    .mul(0.5)
    .add(0.5)
    .pow(7);
  const pulse = cos(t.mul(2.5)).mul(0.2).add(0.49);
  const core = vec3(...G.azure)
    .mul(pulse)
    .add(vec3(0.46, 0.88, 1.34).mul(sweep));
  const rim = vec3(0.012, 0.12, 0.39)
    .mul(smoothstep(0.08, 0.34, length(q)).oneMinus())
    .mul(pulse);
  const lancet = glass.mul(smoothstep(0.83, 0.95, p.y).oneMinus()).mul(smoothstep(0.025, 0.083, base.g.sub(base.r)));
  return core
    .mul(face)
    .mul(blue)
    .add(rim)
    .add(
      vec3(...G.azure)
        .mul(lancet)
        .mul(pulse),
    );
}

function venom(base: RGB) {
  const q = p.sub(vec3(...G.venom));
  const sac = smoothstep(0.22, 0.35, length(q)).oneMinus();
  const peel = smoothstep(0.006, 0.19, base.g.sub(base.b));
  const pulse = sin(t.mul(3.1).sub(q.y.mul(7)))
    .mul(0.35)
    .add(0.92);
  const violet = smoothstep(0.009, 0.1, base.b.sub(max(base.r, base.g))).mul(smoothstep(0.32, 0.67, p.y).oneMinus());
  return vec3(0.51, 0.87, 0.009)
    .mul(sac)
    .mul(peel.pow(1.8))
    .mul(pulse)
    .add(
      vec3(...G.violet)
        .mul(violet)
        .mul(pulse.oneMinus().add(0.42)),
    );
}

function windows(rank: THREE.Node<'float'>) {
  const slit = smoothstep(0.027, 0.044, abs(p.x.add(0.01))).oneMinus();
  const y = abs(p.y.sub(rank.mul(TOWER_COURSE)).sub(2.075));
  const frame = smoothstep(0.122, 0.173, abs(y.sub(0.375))).oneMinus();
  const recessed = smoothstep(0.49, 0.52, p.z).mul(smoothstep(0.56, 0.61, p.z).oneMinus());
  const fire = sin(t.mul(4.2).add(p.y.mul(5)))
    .mul(0.11)
    .add(0.83);
  return vec3(...G.lamp)
    .mul(slit)
    .mul(frame)
    .mul(recessed)
    .mul(fire);
}

/** Keep the deep blue banners dark. Pick out only the crystal, glass and lamps. */
export function buildingLamps(key: BuildingKey, base: RGB, rank: THREE.Node<'float'>): RGB {
  if (key === 'cc' || key === 'barracks') return watchLights(key, base);
  if (key === 'lordAltar') {
    const radius = length(p.xz.sub(vec2(0.04, -0.8)));
    const pool = smoothstep(0.35, 0.62, radius)
      .oneMinus()
      .mul(smoothstep(0.93, 1.06, p.y))
      .mul(smoothstep(1.16, 1.25, p.y).oneMinus());
    const beam = smoothstep(0.05, 0.19, radius)
      .oneMinus()
      .mul(smoothstep(1.08, 1.16, p.y))
      .mul(smoothstep(1.78, 2.01, p.y).oneMinus());
    return vec3(0.18, 1.36, 2.2)
      .mul(pool.add(beam))
      .mul(sin(t.mul(2.7)).mul(0.18).add(0.77));
  }
  if (key === 'ballista') return sapphire(base);
  if (key === 'spike') return venom(base);
  if (key === 'tower') return windows(rank);
  if (key === 'lookout') {
    const lens = smoothstep(0.07, 0.16, length(p.sub(vec3(...G.lens)))).oneMinus();
    return vec3(...G.glass)
      .mul(lens)
      .mul(sin(t.mul(1.7)).mul(0.52).add(1));
  }
  if (key === 'shop') {
    const pane = smoothstep(0.55, 0.8, p.z).mul(smoothstep(0.92, 1.06, p.y).oneMinus());
    const glass = smoothstep(0.062, 0.29, base.b.sub(base.r)).mul(pane);
    const glint = sin(dot(p, vec3(21, 15, 3)).sub(t.mul(2)))
      .mul(0.5)
      .add(0.5)
      .pow(9);
    return mix(vec3(...G.violet), vec3(...G.glass), smoothstep(0.02, 0.18, base.g))
      .mul(glass)
      .mul(glint.add(0.31));
  }
  return vec3(0);
}

/** Only loose ends move. Anchor the cloth at the top and exclude the stones behind it. */
export function bannerPosition(rank: THREE.Node<'float'>): THREE.Node<'vec3'> {
  const x = abs(p.x);
  const cloth = smoothstep(0.83, 0.88, p.z)
    .mul(smoothstep(0.37, 0.44, x))
    .mul(smoothstep(0.76, 0.82, x).oneMinus());
  const y = p.y.sub(rank.mul(TOWER_COURSE));
  const free = cloth.mul(smoothstep(1.58, 3.19, y).oneMinus()).mul(smoothstep(1.33, 1.48, y));
  const phase = t.mul(2.7).add(p.y.mul(4.4)).add(p.x.mul(2.9));
  const wind = GU.uWindAmp.mul(0.46).add(0.72);
  const flap = sin(phase)
    .mul(0.061)
    .add(sin(phase.mul(1.64)).mul(0.02));
  return positionLocal.add(vec3(flap.mul(0.68), float(0), flap.add(0.045)).mul(free).mul(wind));
}

function watchLights(key: 'cc' | 'barracks', base: RGB) {
  const x = abs(p.x);
  const window =
    key === 'cc'
      ? abs(x.sub(0.303))
          .mul(27)
          .max(abs(p.y.sub(2.91)).mul(12))
      : abs(x.sub(1.305))
          .mul(15)
          .max(abs(p.y.sub(2.77)).mul(23));
  const cut = smoothstep(0.64, 1.12, window)
    .oneMinus()
    .mul(smoothstep(0.39, 0.5, p.z));
  const pane = smoothstep(0.012, 0.18, base.r.sub(base.b)).mul(smoothstep(0.055, 0.5, base.r));
  return vec3(...G.lamp)
    .mul(cut.add(pane.mul(cut).mul(0.65)))
    .mul(GU.uNight);
}

/** Keep masts, battlements and the crane beam rigid. Measure wave amplitude from the tie point. */
export function harbourMotion(): RGB {
  const local = p.sub(vec3(PORT.x, 0, PORT.z)).div(PORT.scale);
  const rope = smoothstep(1.24, 1.38, local.x.negate()).mul(smoothstep(0.69, 0.79, local.z));
  const slack = smoothstep(1.19, 1.77, local.y)
    .oneMinus()
    .mul(smoothstep(1.12, 1.2, local.y));
  const swing = sin(t.mul(1.74))
    .mul(0.038 * PORT.scale)
    .mul(rope)
    .mul(slack);
  return positionLocal.add(vec3(swing, 0, swing.mul(0.45)));
}
export function standardMotion(city: THREE.Node<'bool'>): RGB {
  const outer = smoothstep(1.14, 1.24, abs(p.x));
  const high = smoothstep(city.select(3.12, 2.96), city.select(3.25, 3.09), p.y);
  const free = city.select(smoothstep(0.03, 0.36, abs(abs(p.z).sub(1.08))), smoothstep(0.04, 0.41, abs(p.x.add(1.34))));
  const phase = t.mul(3.03).add(p.z.mul(8)).add(p.x.mul(6)).add(p.y.mul(2.9));
  const wave = sin(phase)
    .mul(0.062)
    .add(cos(phase.mul(1.67)).mul(0.019));
  const flap = wave.mul(outer).mul(high).mul(free).mul(GU.uWindAmp.mul(0.56).add(0.54));
  return positionLocal.add(city.select(vec3(flap, 0, 0), vec3(0, 0, flap)));
}

/** The frost tower's light: only the clear blue crystal glows (the blue-grey stone stays dark); the floating crown
 *  is brightest, breathes slowly and a sheen runs over its facets. */
export function crownIce(base: RGB): RGB {
  const crystal = smoothstep(0.16, 0.34, base.b.sub(base.r));
  const crown = smoothstep(3.3, 3.5, p.y);
  const sweep = sin(p.y.mul(9).add(p.x.mul(13)).sub(t.mul(1.9)))
    .mul(0.5)
    .add(0.5)
    .pow(6);
  const pulse = sin(t.mul(1.6)).mul(0.14).add(1);
  return vec3(...G.ice)
    .mul(crown.mul(0.45).add(0.55))
    .mul(pulse.add(sweep.mul(crown).mul(0.6)))
    .mul(crystal);
}

// The crown is isolated above the three dark prongs. Both tiers use the same program.
export function floatingIce(tier: THREE.Node<'float'>): THREE.Node<'vec3'> {
  const p = positionLocal;
  const crown = p.y.greaterThan(3.48).and(p.xz.length().lessThan(0.4));
  const a = GU.uTime.mul(0.58);
  const r = vec3(p.x.mul(cos(a)).add(p.z.mul(sin(a))), p.y.sub(4), p.z.mul(cos(a)).sub(p.x.mul(sin(a))));
  return crown.select(r.mul(tier.mul(0.15).add(1)).add(vec3(0, 4.05, 0)), p);
}

// The city and chain tops lift together. The feet of the chains stay anchored to the stone pylons.
export function shrineMotion(): RGB {
  const hanging = smoothstep(1.2, 1.77, p.y).mul(smoothstep(1.85, 2.28, length(p.xz.sub(vec2(0, -0.8)))).oneMinus());
  return positionLocal.add(vec3(0, sin(t.mul(1.42)).mul(0.048).mul(hanging), 0));
}
export function campStandard(): RGB {
  const tip = smoothstep(3.04, 3.22, p.y).mul(smoothstep(0.12, 0.74, abs(p.x)));
  return positionLocal.add(
    vec3(
      0,
      0,
      sin(t.mul(3.1).add(p.x.mul(7)))
        .mul(0.08)
        .mul(tip),
    ),
  );
}
