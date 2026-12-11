// frost knight visual effects (TSL WebGPU): regal rotating Icecrown runic Death Aura ring under the frost knight's
// feet, crystalline Frost Nova fracture burst, the runeblade cleave & shatter, Raise Dead summoning portals and Frost
// Wyrm arrival / breath impacts — paired with 3D ice spires, shards & frozen zombie ice prisons (lich-ice-fx.ts).
// Meshes join `scene` at module load so warmUp() compiles every shader once (0 late compiles).
import { type FxIn, FxInstances, fbm, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  atan,
  clamp,
  cos,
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
import {
  fxFrostWisps,
  fxIceBurst,
  fxIceRing,
  fxIceShards,
  fxSummonPillar,
  lichIceReset,
  lichIceStep,
} from './lich-ice-fx.ts';
import { fxDust, R } from './particles.ts';
import { scene } from './render.ts';
import { discGeo } from './skill-mats.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
const band = (r: F, c: number, w: number): F => sstep(w * 2, w * 0.4, abs(r.sub(c)));

/** Death Aura ground TSL shader: crisp Icecrown double runic ring, 6-point frost filigree, subtle mist & outer rim. */
function deathAuraMat(k: F): THREE.MeshBasicNodeMaterial {
  const p = positionGeometry.xz;
  const r = p.length();
  const ang = atan(p.y, p.x);
  const t = GU.uTime;
  const innerRunes = smoothstep(0.35, 0.72, sin(ang.mul(36).add(t.mul(0.95)))).mul(
    sin(ang.mul(12).sub(t.mul(0.5)))
      .mul(0.35)
      .add(0.65),
  );
  const outerRunes = smoothstep(0.4, 0.76, sin(ang.mul(60).sub(t.mul(0.55))));
  const hex = pow(abs(cos(ang.mul(3).add(t.mul(0.35)))), 18)
    .mul(smoothstep(0.05, 0.1, r))
    .mul(sstep(0.24, 0.18, r));
  const nodes = pow(abs(cos(ang.mul(3).sub(t.mul(0.25)))), 22).mul(band(r, 0.96, 0.012));
  const innerRing = band(r, 0.21, 0.004)
    .mul(innerRunes.mul(0.75).add(0.4))
    .add(band(r, 0.175, 0.0022).mul(0.7))
    .add(band(r, 0.245, 0.0022).mul(0.55));
  const outerRing = band(r, 0.965, 0.0045)
    .mul(outerRunes.mul(0.6).add(0.35))
    .add(band(r, 0.988, 0.0022).mul(0.65));
  const mist = fbm(vec3(p.mul(3.2), t.mul(0.28)))
    .mul(0.5)
    .add(0.5);
  const coldFill = sstep(0.98, 0.22, r)
    .mul(mist)
    .mul(0.085)
    .add(exp(r.mul(-11)).mul(0.2));
  const pulse = sin(t.mul(2.1)).mul(0.1).add(0.9);
  const crisp = innerRing.mul(0.95).add(hex.mul(0.42)).add(nodes.mul(0.85)).add(outerRing.mul(0.65));
  const col = mix(uRgb([0.08, 0.44, 0.85]), uRgb([0.42, 1.05, 1.45]), crisp.saturate());
  const intensity = crisp.add(coldFill).mul(pulse).mul(k);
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

/** Frost Nova / Frost Wyrm crystalline frost-star fracture disc (additive TSL). */
function frostNovaMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
  const p = positionGeometry.xz;
  const r = p.length();
  const front = float(1).sub(pow(clamp(t.div(0.26), 0, 1).oneMinus(), 3));
  const inside = sstep(0.02, -0.04, r.sub(front));
  const fade = pow(t.oneMinus(), 1.3);
  const ang = atan(p.y, p.x);
  const warp = fbm(vec3(p.mul(4.5), seed.mul(10))).mul(0.16);
  const star = pow(abs(cos(ang.mul(4).add(warp))), 10).mul(r.oneMinus().mul(0.85).add(0.15));
  const subStar = pow(abs(cos(ang.mul(8).add(0.39).sub(warp))), 16)
    .mul(smoothstep(0.1, 0.5, r))
    .mul(sstep(0.95, 0.55, r));
  const ring = exp(abs(r.sub(front)).mul(-24)).mul(1.9);
  const runes = band(r, 0.64, 0.008).mul(smoothstep(0.3, 0.65, sin(ang.mul(36).add(t.mul(4)))));
  const core = exp(r.mul(-6.5)).mul(1.25);
  const col = mix(uRgb([0.14, 0.66, 1.38]), uRgb([0.75, 1.45, 1.95]), ring.add(core).add(star).saturate());
  const glow = inside
    .mul(star.mul(1.1).add(subStar.mul(0.8)).add(runes.mul(1.1)).add(0.1))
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

/** Dark-obsidian contrast underlay under Death Aura so glowing cyan Icecrown runes pop vividly even on bright snow. */
function deathAuraUnderlayMat(k: F): THREE.MeshBasicNodeMaterial {
  const r = positionGeometry.xz.length();
  const inner = sstep(0.28, 0.14, r).mul(0.36);
  const outer = band(r, 0.975, 0.022).mul(0.34);
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.FrontSide,
  });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -1;
  m.colorNode = vec4(uRgb([0.02, 0.07, 0.15]), inner.add(outer).mul(k));
  return m;
}

const auraK = uniform(0);
const deathAuraBase = new THREE.Mesh(discGeo(), deathAuraUnderlayMat(auraK));
deathAuraBase.visible = false;
deathAuraBase.frustumCulled = false;
deathAuraBase.renderOrder = 1;
scene.add(deathAuraBase);

const deathAura = new THREE.Mesh(discGeo(), deathAuraMat(auraK));
deathAura.visible = false;
deathAura.frustumCulled = false;
deathAura.renderOrder = 2;
scene.add(deathAura);

const frostNovas = new FxInstances(discGeo(), frostNovaMat, 14);
frostNovas.mesh.renderOrder = 2;
scene.add(frostNovas.mesh);

/** Crystalline Frost Nova burst at (x, z) with radius `r`: fracture disc + 3D ice spire ring + tumbling ice shards. */
export function fxFrostNova(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.14, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: 1.15 });
  fxIceRing(x, z, r * 0.86, 8, 0.98, 1.3);
  fxIceShards(x, y + 0.7, z, 32, 5.6, 3.4);
  fxFlash(x, y + 1.4, z, 36);
  fxShock(x, z, r, false);
  fxDust(x, z, 12, 2.0, 0.85, 1.0);
  if (inView(x, z, 6)) camShake(0.18);
}

/** the runeblade passive freeze impact at (x, z): icy cleave arc + erupting crystal spike + ice shatter. */
export function fxFrostBite(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  const sz = Math.max(1.9, r);
  frostNovas.fire({ x, y: y + 0.12, z, dx: 0, dy: 0, dz: 1, sx: sz, sy: 1, sz, life: 0.6 });
  fxIceBurst(x, z, 0.92, true);
  fxIceShards(x, y + 0.85, z, 18, 4.4, 2.6);
  fxFlash(x, y + 1.0, z, 18);
}

/** Frost Wyrm dramatic glacial arrival burst around frost knight at (x, z). */
export function fxWyrmArrive(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.15, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: 1.35 });
  fxIceRing(x, z, r * 0.82, 10, 1.25, 1.55);
  fxIceShards(x, y + 1.1, z, 42, 6.8, 4.4);
  fxFlash(x, y + 2.2, z, 48);
  fxShock(x, z, r, false);
  if (inView(x, z, 8)) camShake(0.24);
}

/** Frost Wyrm breath ground impact at (x, z) with radius `r`: cryo crater + erupting ice spires + shards. */
export function fxWyrmImpact(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.14, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: 0.95 });
  fxIceRing(x, z, r * 0.72, 5, 0.82, 1.05);
  fxIceShards(x, y + 0.7, z, 24, 5.2, 3.0);
  fxFlash(x, y + 1.2, z, 30);
  if (inView(x, z, 6)) camShake(0.12);
}

/** Ghoul materialisation / dissolution necromantic cold burst at (x, z). */
export function fxSummonPoof(x: number, z: number, born: boolean): void {
  const y = groundY(x, z);
  const sz = born ? 1.75 : 1.15;
  frostNovas.fire({ x, y: y + 0.11, z, dx: 0, dy: 0, dz: 1, sx: sz, sy: 1, sz, life: 0.62 });
  if (born) fxSummonPillar(x, z);
  fxFrostWisps(x, y + 0.3, z, born ? 12 : 6, born ? 1.1 : 0.7);
  fxDust(x, z, born ? 8 : 5, 1.4, 0.65, 0.8);
}

/** New game: clear active frost pools, 3D crystals & hide Death Aura. */
export function lichFxReset(): void {
  frostNovas.clear();
  lichIceReset();
  auraK.value = 0;
  deathAuraBase.visible = false;
  deathAura.visible = false;
}

let auraWisp = 0;
let bladeMote = 0;
onFxStep((dt) => {
  frostNovas.step(dt);
  lichIceStep(dt);
  const s = heroUnit();
  const isLich = !!s && G.hero.kind === 'lichking';
  const on = isLich && G.hero.skills.deathaura > 0;
  auraK.value = Math.min(1, Math.max(0, auraK.value + (on ? dt : -dt) / 0.35));
  deathAuraBase.visible = deathAura.visible = auraK.value > 0;
  if (isLich && s) {
    // Subtle ambient the runeblade cold-motes even before Death Aura is learnt
    bladeMote += dt * 2.6;
    for (; bladeMote >= 1; bladeMote--) {
      fxFrostWisps(s.x, groundY(s.x, s.z) + 0.75, s.z, 1, 0.55);
    }
  }
  if (!deathAura.visible || !s) return;
  const r = SKILL.deathaura.r + talentSum('auraR');
  const y = groundY(s.x, s.z);
  deathAuraBase.position.set(s.x, y + 0.08, s.z);
  deathAuraBase.scale.setScalar(r);
  deathAura.position.set(s.x, y + 0.1, s.z);
  deathAura.scale.setScalar(r);
  auraWisp += dt * 5.5;
  for (; auraWisp >= 1; auraWisp--) {
    const a = R() * Math.PI * 2;
    const d = 1.0 + R() * Math.min(3.2, r * 0.32);
    fxFrostWisps(s.x + Math.cos(a) * d, y + 0.2, s.z + Math.sin(a) * d, 1, 0.25);
  }
});
