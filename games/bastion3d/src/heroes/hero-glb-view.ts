// Skinned mocap GLB units (守夜人, 铸铁守卫, 烈刃剑圣, 霜誓骑士, 食尸鬼), pooled & posed by hero-glb-anim.ts.
import { TAU } from '@wc3dev/core';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import { GLB_HERO_KEYS, GLB_HEROES, type GlbHeroSpec, type GlbHeroKey as Key } from '../data/hero-glb.ts';
import { PERK_VAL } from '../data/skills.ts';
import { SOUL_LOOK } from '../data/summon-growth.ts';
import { HERO_VIEW } from '../data/view-units.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { scene } from '../render/render.ts';
import { HERO_ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { soldierRate } from '../units/stat-mods.ts';
import type { Soldier } from '../units/units.ts';
import { bladeTrail } from './blade-trail.ts';
import { finishHeroSurface, heroFlare, mountProp, shapeClips } from './clip-motion.ts';
import { forgeLook } from './forge-look.ts';
import { prepareGuardian } from './frost-guardian.ts';
import { createHeroGlbAnim, type HeroGlbAnim, type HeroGlbIn } from './hero-glb-anim.ts';
import { GLB_HERO_URLS } from './hero-glb-urls.ts';
import { hasPerk } from './hero-perks.ts';
import { heroCastMode, heroCastTime, heroGlow } from './hero-view.ts';
import { padRig } from './rig-pad.ts';
import { soulStacks } from './summon-souls.ts';
import { gild, sunlight } from './sun-brush.ts';

interface LoadedSlot {
  anim: HeroGlbAnim;
  trail: ReturnType<typeof bladeTrail>;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  /** [layer][clip] actions, paused: their times and weights are set per frame */
  acts: THREE.AnimationAction[][];
  drawn: boolean;
  wasDrawn: boolean;
  at: { x: number; z: number; speed: number; id: number };
}
interface LoadedPool {
  forge: ReturnType<typeof forgeLook>;
  spec: GlbHeroSpec;
  body: THREE.MeshStandardMaterial[];
  props: { mats: THREE.MeshStandardMaterial[]; glow: number }[];
  /** bind-pose height of the model, m */
  restH: number;
  slots: LoadedSlot[];
}
const H: Partial<Record<Key, LoadedPool>> = {};
let gdt = 0;
let bladeWind = 0;
const inp: HeroGlbIn = {
  id: -1,
  alive: true,
  mode: 0,
  mt: 0,
  shotT: 9,
  cd: 0,
  rate: 1,
  hitT: -99,
  time: 0,
  speed: 0,
  cast: -1,
  castT: 0,
};
/** Shadows both ways, both faces (scans have thin shells), and emissive glow; stays opaque to share GLB pipelines. */
function dress(root: THREE.Object3D, glow: number, mats: THREE.MeshStandardMaterial[]): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const m = mesh.material as THREE.MeshStandardMaterial;
    if (!mats.includes(m)) finishHeroSurface(m);
    m.emissiveIntensity = glow;
    mats.push(m);
  });
}
/** Two paused actions per clip: upper bones (`spec.upper`) and the rest, so casts can play over walking legs. */
function layerActions(
  mixer: THREE.AnimationMixer,
  clips: THREE.AnimationClip[],
  spec: GlbHeroSpec,
): THREE.AnimationAction[][] {
  return [false, true].map((upper) =>
    spec.clips.map((name) => {
      const clip = clips.find((c) => c.name === name);
      if (!clip) throw new Error(`${spec.name} GLB has no clip ${name}`);
      const tracks = clip.tracks.filter((t) => spec.upper.test(t.name) === upper);
      const act = mixer.clipAction(new THREE.AnimationClip(`${name}#${+upper}`, clip.duration, tracks));
      act.play();
      act.paused = true;
      return act;
    }),
  );
}
function makeSlot(model: THREE.Object3D, clips: THREE.AnimationClip[], spec: GlbHeroSpec, slotIdx: number): LoadedSlot {
  const root = new THREE.Group();
  root.name = slotIdx ? `${spec.name}#${slotIdx}` : spec.name;
  root.add(model);
  root.visible = false;
  scene.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const acts = layerActions(mixer, clips, spec);
  const anim = createHeroGlbAnim(spec);
  anim.init(acts[0].map((a) => a.getClip().duration));
  const trail = bladeTrail(model, spec);
  return { trail, anim, root, mixer, acts, drawn: false, wasDrawn: false, at: { x: 0, z: 0, speed: 0, id: -1 } };
}
async function loadOne(loader: GLTFLoader, key: Key): Promise<void> {
  if (H[key]) return;
  const spec = GLB_HEROES[key];
  const u = GLB_HERO_URLS[key];
  const [bodyGltf, ...propGltfs] = await Promise.all([
    loader.loadAsync(u.body),
    ...u.props.map((p) => loader.loadAsync(p)),
  ]);
  shapeClips(bodyGltf.animations, key);
  const base = bodyGltf.scene;
  registerPortrait(key, base, bodyGltf.animations);
  const body: THREE.MeshStandardMaterial[] = [];
  dress(base, spec.bodyGlow, body);
  padRig(base);
  const props: LoadedPool['props'] = [];
  for (let i = 0; i < spec.props.length; i++) {
    const pSpec = spec.props[i];
    const mats: THREE.MeshStandardMaterial[] = [];
    dress(propGltfs[i].scene, pSpec.glow, mats);
    const bone = base.getObjectByName(pSpec.bone);
    if (!bone) throw new Error(`${spec.name} GLB has no ${pSpec.bone} bone`);
    const grip = mountProp(propGltfs[i].scene, pSpec);
    if (key === 'blademaster' || key === 'lichking') grip.name = 'sword-edge';
    else grip.name = i === 0 ? 'forge-edge' : 'forge-shield';
    bone.add(grip);
    props.push({ mats, glow: pSpec.glow });
  }
  // Clone after rig padding (portrait shares inverse binds) and after attaching the sword.
  prepareGuardian(key, base, bodyGltf.animations);
  base.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(base);
  const n = spec.pool ?? 1;
  const forge = forgeLook(key, base, body, props[0]?.mats, props[1]?.mats);
  const slots: LoadedSlot[] = [];
  for (let i = 0; i < n; i++) {
    const model = i === 0 ? base : cloneSkinned(base);
    slots.push(makeSlot(model, bodyGltf.animations, spec, i));
  }
  H[key] = { forge, spec, body, props, restH: box.max.y - box.min.y, slots };
}
/** Loads all skinned GLB heroes/summons and their props before warmUp so pipelines compile up front. */
export async function loadGlbHeroes(): Promise<void> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(GLB_HERO_KEYS.map((k) => loadOne(loader, k)));
}
let substep = 0;
let ticks = 0;
export function glbHeroesBegin(dt: number, alpha: number, hz: number): void {
  sunlight.visible = false;
  substep = alpha;
  ticks = hz;
  gdt = dt;
  for (const k of GLB_HERO_KEYS) {
    const p = H[k];
    if (!p) continue;
    for (const slot of p.slots) {
      slot.wasDrawn = slot.drawn;
      slot.drawn = false;
    }
  }
}
function pickSlot(p: LoadedPool, id: number): LoadedSlot | null {
  for (const s of p.slots) if (s.at.id === id && !s.drawn) return s;
  for (const s of p.slots) if (!s.drawn && !s.wasDrawn) return s;
  for (const s of p.slots) if (!s.drawn) return s;
  return null;
}
function fillInput(key: Key, s: Soldier, speed: number): void {
  inp.id = s.id;
  inp.alive = s.alive;
  inp.mode = s.mode;
  inp.mt = s.mt;
  inp.shotT = s.shotT;
  inp.cd = s.cd;
  inp.rate = s.def.rate;
  if (key === 'blademaster' || key === 'lichking') {
    inp.rate = soldierRate(s);
    // The blow is resolved on the next whole step. Hold the contact for that tick.
    inp.cd = (Math.ceil(s.cd * ticks) - substep) / ticks;
    if (s.shotT > 0) inp.shotT += substep / ticks;
  }
  inp.hitT = s.hitT;
  inp.time = G.time;
  inp.speed = speed;
  if (key === 'blademaster' && s.alive && G.hero.st.bladestorm > 0) {
    inp.cast = HERO_ANIM.bladestorm;
    inp.castT = G.time;
    return;
  }
  inp.cast = s.alive && s.slot === G.hero.slot && s.def.hero ? heroCastMode() : -1;
  inp.castT = heroCastTime();
}
/** Draws soldier `s` using a pooled skinned GLB slot at (x, y, z) facing `yaw`. */
export function glbHeroDraw(key: Key, s: Soldier, x: number, y: number, z: number, yaw: number, hold: boolean): void {
  const p = H[key];
  if (!p) return;
  const h = pickSlot(p, s.id);
  if (!h) return;
  h.drawn = true;
  if (hold && h.wasDrawn && h.at.id === s.id) return;
  if (h.at.id !== s.id) {
    h.at.id = s.id;
    h.at.speed = 0;
  } else if (gdt > 0) {
    const v = Math.hypot(x - h.at.x, z - h.at.z) / gdt;
    h.at.speed += (v - h.at.speed) * Math.min(1, gdt * p.spec.speedEase);
  }
  h.at.x = x;
  h.at.z = z;
  const avatarMul = key === 'iron' && s.alive && G.hero.st.unbowed > 0 && hasPerk('avatar') ? PERK_VAL.avatar.scale : 1;
  const spinning = key === 'blademaster' && s.alive && G.hero.st.bladestorm > 0;
  h.root.position.set(x, y, z);
  h.root.rotation.y = spinning ? (G.time * 22) % TAU : yaw;
  const soulMul = p.spec.souls ? 1 + soulStacks() * SOUL_LOOK.size : 1;
  h.root.scale.setScalar((p.spec.perSc * s.def.sc * avatarMul * soulMul) / p.restH);
  fillInput(key, s, h.at.speed);
  h.anim.step(inp, gdt);
  for (let l = 0; l < h.acts.length; l++) {
    const row = h.acts[l];
    for (let i = 0; i < row.length; i++) {
      row[i].time = h.anim.t[i];
      row[i].setEffectiveWeight(h.anim.w[l][i]);
    }
  }
  h.mixer.update(0);
  h.trail(h.anim, gdt);
}
function applyStealth(mats: readonly THREE.MeshStandardMaterial[], w: number): void {
  for (const m of mats) m.color.setRGB(1 - 0.62 * w, 1 - 0.16 * w, 1 + 0.6 * w);
}
function visibleFlare(p: LoadedPool): number {
  let any = false;
  let flare = 0;
  for (const slot of p.slots) {
    slot.root.visible = slot.drawn;
    if (slot.drawn) any = true;
    if (slot.drawn && slot.anim.cur === slot.anim.idx.Attack)
      flare = Math.max(flare, heroFlare(slot.anim.t[slot.anim.cur], p.spec.attack.hit));
  }
  return any ? flare : -1;
}
function endPool(p: LoadedPool, glowDelta: number): void {
  const flare = visibleFlare(p);
  if (flare < 0) return;
  const anim = p.slots[0].anim;
  p.forge(gdt, flare, anim);
  const wind = p.spec.stealth ? bladeWind : 0;
  if (p.spec.stealth) {
    applyStealth(p.body, wind);
    for (const pr of p.props) gild(pr.mats, wind, flare);
  }
  if (!(p.spec.glowGain || p.spec.souls || p.spec.stealth)) return;
  const soul = p.spec.souls ? 1 + soulStacks() * SOUL_LOOK.glow : 1;
  const lift = (1 + glowDelta * p.spec.glowGain) * soul * (1 + wind * 0.85);
  for (const m of p.body) m.emissiveIntensity = p.spec.bodyGlow * lift * (1 + 0.75 * flare);
  for (const pr of p.props) for (const m of pr.mats) m.emissiveIntensity = pr.glow * lift * (1 + 2.3 * flare);
}
export function glbHeroesEnd(): void {
  const wantWind = G.hero.st.windwalk > 0 ? 1 : 0;
  bladeWind += (wantWind - bladeWind) * (gdt > 0 ? Math.min(1, gdt * 10) : 1);
  const rawGlow = G.hero.st.bladestorm > 0 ? Math.max(heroGlow(), 2.2) : heroGlow();
  const glowDelta = rawGlow - HERO_VIEW.glow.idle;
  for (const k of GLB_HERO_KEYS) {
    const p = H[k];
    if (p) endPool(p, glowDelta);
  }
}
/** Dev / tests: current clip state and drawn count of GLB unit `key`, or null before it loads. */
export function glbHeroState(
  key: Key,
): { shown: boolean; count: number; clip: string; legs: string; t: number } | null {
  const p = H[key];
  if (!p) return null;
  let count = 0;
  let first: LoadedSlot | null = null;
  for (const s of p.slots) {
    if (!s.root.visible) continue;
    first ??= s;
    count++;
  }
  const h = first ?? p.slots[0];
  return {
    shown: count > 0,
    count,
    clip: p.spec.clips[h.anim.cur],
    legs: p.spec.clips[h.anim.legs],
    t: h.anim.t[h.anim.cur],
  };
}
