// Procedural 3D geometries and GPU TSL materials for ARPG ground loot: mythic relic crystal, starburst flare,
// swirling sky pillars with tinted cores and rotating ground rune circles.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  abs,
  atan,
  cos,
  exp,
  Fn,
  float,
  fract,
  If,
  instancedBufferAttribute,
  length,
  max,
  positionGeometry,
  positionLocal,
  positionView,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { LOOT_VIEW as V } from '../data/view.ts';
import { GU } from '../render/uniforms.ts';

/** Tiered styling for ground loot beams, rune circles, starburst flares and auto-shown plates. */
export const LOOT_STYLE = {
  coreAlpha: 0.125,
  ringGain: 0.24,
  gemGain: 0.55,
  glintGain: 0.27,
  beamHScale: 0.76,
  setBeamH: 8.4,
  ringY: 0.08,
  ringR: [1.1, 1.55, 2.05, 2.75, 3.85] as readonly number[],
  setRingR: 3.25,
  flare: 0.95,
  autoLabelMin: 2,
  autoLabelMax: 10,
  labelStackH: 32,
} as const;

type Attr = THREE.InstancedBufferAttribute;
const meta3 = (a: Attr) => vec3(instancedBufferAttribute(a, 'vec3') as unknown as THREE.Vector3);
const safePow = (x: THREE.Node<'float'>, e: number) => pow(max(float(1e-4), x), float(e));

function strip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(out.attributes)) if (k !== 'position' && k !== 'normal') out.deleteAttribute(k);
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
}

/** Faceted mythic crystal encircled by a tilted halo ring, centred at the origin (`size` m across). */
export function lootRelicGeo(size: number): THREE.BufferGeometry {
  const crystal = new THREE.OctahedronGeometry(size * 0.58, 0);
  crystal.scale(0.78, 1.48, 0.78);
  const ring = new THREE.TorusGeometry(size * 0.78, size * 0.085, 6, 18);
  ring.rotateX(Math.PI * 0.36);
  ring.rotateZ(Math.PI * 0.18);
  const merged = mergeGeometries([strip(crystal), strip(ring)], false);
  crystal.dispose();
  ring.dispose();
  return merged;
}

/** Three crossed quads centred at the origin so a glowing starburst flare reads from every camera angle. */
export function lootFlareGeo(size: number): THREE.BufferGeometry {
  const mk = (rx: number, ry: number): THREE.BufferGeometry => {
    const p = new THREE.PlaneGeometry(size, size);
    if (rx) p.rotateX(rx);
    if (ry) p.rotateY(ry);
    return p;
  };
  const a = mk(0, 0);
  const b = mk(0, Math.PI / 2);
  const c = mk(Math.PI / 2, 0);
  const merged = mergeGeometries([a, b, c], false);
  a.dispose();
  b.dispose();
  c.dispose();
  return merged;
}

function additiveMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.blending = THREE.AdditiveBlending;
  m.forceSinglePass = true;
  return m;
}

// Keep the pickup rune and gem readable at close range without a full-height flare over the combatants.
const beamGain = smoothstep(float(22), float(43), length(positionView)).mul(0.945).add(0.055);

/** Outer flared energy pillar: dual helical rising ribbons + shimmering upward motes. */
function shadeBeam(info: THREE.Node<'vec3'>): THREE.Node<'float'> {
  const ph = info.x;
  const tier = info.y;
  const u = uv();
  const fade = safePow(u.y.oneMinus(), 1.75).mul(smoothstep(float(0), float(0.06), u.y));
  const sw1 = sin(u.x.mul(18.85).add(u.y.mul(11)).sub(GU.uTime.mul(3.6)).add(ph))
    .mul(0.5)
    .add(0.5);
  const sw2 = sin(u.x.mul(12.56).sub(u.y.mul(8.5)).sub(GU.uTime.mul(2.4)).sub(ph))
    .mul(0.5)
    .add(0.5);
  const ribbon = float(0.42).add(sw1.mul(0.38)).add(sw2.mul(0.28));
  const mote = safePow(sin(u.x.mul(31.4).add(ph)).mul(sin(u.y.mul(16).sub(GU.uTime.mul(4.5)).add(ph))), 4);
  const pulse = float(1).add(sin(GU.uTime.mul(V.pulse).add(ph)).mul(V.pulseAmt));
  const k = fade
    .mul(ribbon.add(mote.mul(1.4)))
    .mul(pulse)
    .mul(V.beamAlpha)
    .mul(beamGain)
    .mul(float(0.75).add(tier.mul(1.15)));
  return k;
}

/** Keep the centre tinted even when several additive pillars overlap. */
function shadeCore(info: THREE.Node<'vec3'>): THREE.Node<'float'> {
  const u = uv();
  const streak = float(0.78).add(sin(u.y.mul(18).sub(GU.uTime.mul(6.5)).add(info.x)).mul(0.22));
  const k = safePow(u.y.oneMinus(), 2.1)
    .mul(streak)
    .mul(LOOT_STYLE.coreAlpha)
    .mul(beamGain)
    .mul(float(0.9).add(info.y.mul(1.6)));
  return k;
}

/** Rotating ground arcane magic circle: light pool, notched spinning rune rings, cross glint and expanding pulse. */
function shadeRing(info: THREE.Node<'vec3'>): THREE.Node<'float'> {
  const ph = info.x;
  const tier = info.y;
  const p = uv().mul(2).sub(1);
  const r = length(p);
  // offset x away from (0, 0) so WGSL atan2(0, 0) never produces NaN into HDR bloom
  const ang = atan(p.y, p.x.add(1e-5));
  const pool = safePow(float(1).sub(r), 2.3).mul(float(0.38).add(tier.mul(0.65)));
  const outer = exp(abs(r.sub(0.74)).mul(-28)).mul(
    float(0.55).add(sin(ang.mul(12).add(GU.uTime.mul(1.6)).add(ph)).mul(0.45)),
  );
  const inner = exp(abs(r.sub(0.44)).mul(-26)).mul(
    float(0.45).add(cos(ang.mul(8).sub(GU.uTime.mul(2.2)).sub(ph)).mul(0.55)),
  );
  const waveR = fract(GU.uTime.mul(0.55).add(ph.mul(0.17)));
  const wave = exp(abs(r.sub(waveR)).mul(-24))
    .mul(safePow(float(1).sub(waveR), 1.6))
    .mul(smoothstep(float(0.25), float(0.6), tier));
  const cross = exp(abs(p.x).mul(-16))
    .add(exp(abs(p.y).mul(-16)))
    .mul(max(float(0), float(0.85).sub(r)))
    .mul(0.32);
  const edge = smoothstep(float(1), float(0.88), r);
  const lit = pool
    .add(outer.mul(0.95))
    .add(inner.mul(0.75))
    .add(wave.mul(1.15))
    .add(cross)
    .mul(edge)
    .mul(LOOT_STYLE.ringGain)
    .mul(float(0.8).add(tier.mul(1.2)));
  return lit;
}

/** Mythic relic crystal + orbiting ring: spins around its own instance centre (`meta` = phase, tier, scale) & bobs. */
export function lootGemMat(meta: Attr): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  const info = meta3(meta);
  const ph = info.x;
  const tier = info.y;
  const sc = info.z;
  const a = GU.uTime.mul(V.spin).add(ph);
  const c = cos(a);
  const s = sin(a);
  // positionLocal is post-instanceMatrix: rotate the local offset `rel` around the instance's own origin
  const rel = positionGeometry.mul(sc);
  const bob = sin(GU.uTime.mul(2.4).add(ph)).mul(V.bob);
  const rot = vec3(rel.x.mul(c).add(rel.z.mul(s)), rel.y.add(bob), rel.z.mul(c).sub(rel.x.mul(s)));
  m.positionNode = positionLocal.add(rot.sub(rel));
  const sheen = float(0.95)
    .add(smoothstep(float(-0.2), float(0.35), positionGeometry.y).mul(0.95))
    .add(tier.mul(0.85))
    .mul(LOOT_STYLE.gemGain);
  m.colorNode = vec4(sheen, sheen, sheen, 1);
  return m;
}

/** Starburst cross-glint pulsing at the floating crystal's heart. */
function shadeFlare(info: THREE.Node<'vec3'>): THREE.Node<'float'> {
  const ph = info.x;
  const p = uv().mul(2).sub(1);
  const starX = exp(abs(p.y).mul(-12)).mul(exp(abs(p.x).mul(-2.2)));
  const starY = exp(abs(p.x).mul(-12)).mul(exp(abs(p.y).mul(-2.2)));
  const dot = exp(length(p).mul(-5.5));
  const tw = float(0.75).add(sin(GU.uTime.mul(4.2).add(ph)).mul(0.25));
  const k = starX
    .add(starY)
    .mul(0.75)
    .add(dot)
    .mul(tw)
    .mul(LOOT_STYLE.glintGain)
    .mul(float(0.65).add(info.y.mul(1.25)));
  return k;
}

// Identical vertex layouts and uniform branches let all four additive layers share one GPU pipeline.
const layerId = { beam: 0, core: 1, ring: 2, flare: 3 } as const;
export function lootLightMat(meta: Attr, layer: keyof typeof layerId): THREE.MeshBasicNodeMaterial {
  const m = additiveMat();
  const info = meta3(meta);
  const id = uniform(layerId[layer]);
  const bob = sin(GU.uTime.mul(2.4).add(info.x)).mul(V.bob);
  m.positionNode = positionLocal.add(vec3(0, id.equal(layerId.flare).select(bob, 0), 0));
  m.colorNode = Fn(() => {
    const gain = float(0).toVar();
    If(id.equal(layerId.beam), () => {
      gain.assign(shadeBeam(info));
    })
      .ElseIf(id.equal(layerId.core), () => {
        gain.assign(shadeCore(info));
      })
      .ElseIf(id.equal(layerId.ring), () => {
        gain.assign(shadeRing(info));
      })
      .Else(() => {
        gain.assign(shadeFlare(info));
      });
    return vec4(gain, gain, gain, 1);
  })();
  return m;
}
