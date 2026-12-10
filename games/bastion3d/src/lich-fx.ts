// Lich King visual effects (TSL WebGPU): permanent rotating runic Death Aura ring under the Lich King's feet,
// crystalline Frost Nova burst disc, Frostmourne freeze shatter, Raise Dead wisps and Frost Wyrm breath impacts.
// Meshes join `scene` at module load so warmUp() compiles every shader once (0 late compiles).
import { type FxIn, FxInstances, fbm, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  atan,
  clamp,
  exp,
  float,
  mix,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { camShake } from './camera.ts';
import { SKILL } from './data/skills.ts';
import { fxFlash, fxShock, onFxStep } from './fx.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { heroUnit, talentSum } from './hero.ts';
import { inView } from './in-view.ts';
import { fxDust, fxSparks, R } from './particles.ts';
import { scene } from './render.ts';
import { discGeo } from './skill-mats.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
const band = (r: F, c: number, w: number): F => sstep(w * 2, w, abs(r.sub(c)));

/** Death Aura ground TSL shader: inner Icecrown runic sigil + swirling cold mist + outer aura-range glyph perimeter. */
function deathAuraMat(k: F): THREE.MeshBasicNodeMaterial {
  const p = positionGeometry.xz;
  const r = p.length();
  const ang = atan(p.y, p.x);
  const t = GU.uTime;
  // Counter-rotating rune bands: inner Icecrown sigil near Lich King + outer range perimeter
  const innerTicks = smoothstep(0.25, 0.55, sin(ang.mul(24).add(t.mul(1.6))));
  const outerTicks = smoothstep(0.32, 0.62, sin(ang.mul(48).sub(t.mul(0.85))));
  const spokes = pow(
    sin(ang.mul(6).add(t.mul(0.7)))
      .mul(0.5)
      .add(0.5),
    10,
  )
    .mul(smoothstep(0.06, 0.16, r))
    .mul(sstep(0.32, 0.24, r));
  const innerRing = band(r, 0.22, 0.012)
    .mul(innerTicks.mul(0.75).add(0.45))
    .add(band(r, 0.15, 0.005));
  const outerRing = band(r, 0.96, 0.012)
    .mul(outerTicks.mul(0.65).add(0.4))
    .add(band(r, 0.99, 0.004).mul(0.55));
  const mist = fbm(vec3(p.mul(3.5), t.mul(0.35)))
    .mul(0.5)
    .add(0.5);
  const coldFill = sstep(0.98, 0.2, r)
    .mul(mist)
    .mul(0.16)
    .add(exp(r.mul(-8)).mul(0.32));
  const pulse = sin(t.mul(2.4)).mul(0.12).add(0.88);
  const col = mix(uRgb([0.14, 0.55, 0.95]), uRgb([0.55, 1.35, 1.9]), innerRing.add(spokes).saturate());
  const intensity = innerRing.mul(1.35).add(spokes.mul(0.95)).add(outerRing.mul(0.7)).add(coldFill).mul(pulse).mul(k);
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.colorNode = vec4(col.mul(intensity), 1);
  return m;
}

/** Frost Nova / Frost Wyrm crystalline ice-star burst disc (additive TSL). */
function frostNovaMat({ t }: FxIn): THREE.MeshBasicNodeMaterial {
  const p = positionGeometry.xz;
  const r = p.length();
  const front = float(1).sub(pow(clamp(t.div(0.28), 0, 1).oneMinus(), 3));
  const inside = sstep(0.02, -0.04, r.sub(front));
  const fade = pow(t.oneMinus(), 1.35);
  const ang = atan(p.y, p.x);
  const star = pow(sin(ang.mul(8)).mul(0.5).add(0.5), 6).mul(r.oneMinus().mul(0.85).add(0.15));
  const ring = exp(abs(r.sub(front)).mul(-18)).mul(2.4);
  const runes = band(r, 0.62, 0.015).mul(smoothstep(0.2, 0.5, sin(ang.mul(32).add(t.mul(5)))));
  const core = exp(r.mul(-5)).mul(1.6);
  const col = mix(uRgb([0.22, 0.78, 1.65]), uRgb([0.85, 1.65, 2.2]), ring.add(core).saturate());
  const glow = inside
    .mul(star.mul(1.15).add(runes.mul(1.2)).add(0.14))
    .add(ring)
    .add(core)
    .mul(fade);
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -3;
  m.colorNode = vec4(col.mul(glow), 1);
  return m;
}

const auraK = uniform(0);
const deathAura = new THREE.Mesh(discGeo(), deathAuraMat(auraK));
deathAura.visible = false;
deathAura.frustumCulled = false;
deathAura.renderOrder = 1;
scene.add(deathAura);

const frostNovas = new FxInstances(discGeo(), frostNovaMat, 12);
frostNovas.mesh.renderOrder = 2;
scene.add(frostNovas.mesh);

/** Crystalline Frost Nova burst at (x, z) with radius `r`. */
export function fxFrostNova(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.14, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: 1.05 });
  fxFlash(x, y + 1.4, z, 42);
  fxShock(x, z, r, false);
  fxSparks(x, y + 0.8, z, 36, 6.2);
  fxDust(x, z, 14, 2.2, 0.9, 1.1);
  if (inView(x, z, 6)) camShake(0.18);
}

/** Frostmourne passive freeze impact at (x, z). */
export function fxFrostBite(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({
    x,
    y: y + 0.12,
    z,
    dx: 0,
    dy: 0,
    dz: 1,
    sx: Math.max(1.8, r),
    sy: 1,
    sz: Math.max(1.8, r),
    life: 0.55,
  });
  fxSparks(x, y + 0.9, z, 16, 4.2);
  fxFlash(x, y + 1.0, z, 18);
}

/** Frost Wyrm breath ground impact at (x, z) with radius `r`. */
export function fxWyrmImpact(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.14, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: 0.9 });
  fxSparks(x, y + 0.7, z, 28, 5.5);
  fxFlash(x, y + 1.2, z, 32);
  if (inView(x, z, 6)) camShake(0.12);
}

/** Ghoul materialisation / dissolution cold burst at (x, z). */
export function fxSummonPoof(x: number, z: number, born: boolean): void {
  const y = groundY(x, z);
  frostNovas.fire({
    x,
    y: y + 0.11,
    z,
    dx: 0,
    dy: 0,
    dz: 1,
    sx: born ? 1.6 : 1.1,
    sy: 1,
    sz: born ? 1.6 : 1.1,
    life: 0.5,
  });
  fxSparks(x, y + 0.6, z, born ? 14 : 8, 3.2);
  fxDust(x, z, born ? 8 : 5, 1.4, 0.65, 0.8);
}

/** New game: clear active frost pools & hide Death Aura. */
export function lichFxReset(): void {
  frostNovas.clear();
  auraK.value = 0;
  deathAura.visible = false;
}

let auraWisp = 0;
onFxStep((dt) => {
  frostNovas.step(dt);
  const s = heroUnit();
  const on = !!s && G.hero.kind === 'lichking' && G.hero.skills.deathaura > 0;
  auraK.value = Math.min(1, Math.max(0, auraK.value + (on ? dt : -dt) / 0.35));
  deathAura.visible = auraK.value > 0;
  if (!deathAura.visible || !s) return;
  const r = SKILL.deathaura.r + talentSum('auraR');
  deathAura.position.set(s.x, groundY(s.x, s.z) + 0.1, s.z);
  deathAura.scale.setScalar(r);
  auraWisp += dt * 7;
  for (; auraWisp >= 1; auraWisp--) {
    const a = R() * Math.PI * 2;
    const d = 1.2 + R() * Math.min(3.5, r * 0.35);
    fxSparks(s.x + Math.cos(a) * d, groundY(s.x, s.z) + 0.35, s.z + Math.sin(a) * d, 1, 1.4);
  }
});
