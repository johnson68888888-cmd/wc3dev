// Skinned mocap GLB heroes in the world (霜誓骑士 `lichking`, 铸铁守卫 `iron`), posed per frame by hero-glb-anim.ts.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import frostKnightUrl from '../assets/models/frost-knight.glb?url';
import frostSwordUrl from '../assets/models/frost-sword.glb?url';
import ironGuardUrl from '../assets/models/iron-guard.glb?url';
import ironHammerUrl from '../assets/models/iron-hammer.glb?url';
import ironShieldUrl from '../assets/models/iron-shield.glb?url';
import { GLB_HERO_KEYS, GLB_HEROES, type GlbHeroKey, type GlbHeroSpec, type PropSocket } from '../data/hero-glb.ts';
import { PERK_VAL } from '../data/skills.ts';
import { HERO_VIEW } from '../data/view-units.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { createHeroGlbAnim, type HeroGlbAnim, type HeroGlbIn } from './hero-glb-anim.ts';
import { hasPerk } from './hero-perks.ts';
import { heroCastMode, heroCastTime, heroGlow } from './hero-view.ts';

interface LoadedHero {
  spec: GlbHeroSpec;
  anim: HeroGlbAnim;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  /** [layer][clip] actions, paused: their times and weights are set per frame */
  acts: THREE.AnimationAction[][];
  body: THREE.MeshStandardMaterial[];
  props: { mats: THREE.MeshStandardMaterial[]; glow: number }[];
  /** bind-pose height of the model, m */
  restH: number;
  drawn: boolean;
  at: { x: number; z: number; speed: number; id: number };
}

const URLS: Readonly<Record<GlbHeroKey, { body: string; props: readonly string[] }>> = {
  lichking: { body: frostKnightUrl, props: [frostSwordUrl] },
  iron: { body: ironGuardUrl, props: [ironHammerUrl, ironShieldUrl] },
};

const H: Partial<Record<GlbHeroKey, LoadedHero>> = {};
let gdt = 0;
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

/** Shadows both ways, both faces (scans have thin shells), glow; collects materials. */
function dress(root: THREE.Object3D, glow: number, mats: THREE.MeshStandardMaterial[]): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const m = mesh.material as THREE.MeshStandardMaterial;
    m.side = THREE.DoubleSide;
    m.emissiveIntensity = glow;
    mats.push(m);
  });
}

/** Mounts a prop on its rig bone using an orthonormal basis (+Y up, +Z front, +X right = up × front). */
function mountProp(obj: THREE.Object3D, s: PropSocket): THREE.Group {
  const up = new THREE.Vector3(...s.up).normalize();
  const front = new THREE.Vector3(...s.front).normalize();
  const right = new THREE.Vector3().crossVectors(up, front).normalize();
  front.crossVectors(right, up).normalize();
  const g = new THREE.Group();
  g.position.set(...s.pos);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, front));
  g.scale.setScalar(s.scale);
  g.add(obj);
  return g;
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

async function loadOne(loader: GLTFLoader, key: GlbHeroKey): Promise<void> {
  if (H[key]) return;
  const spec = GLB_HEROES[key];
  const u = URLS[key];
  const [bodyGltf, ...propGltfs] = await Promise.all([
    loader.loadAsync(u.body),
    ...u.props.map((p) => loader.loadAsync(p)),
  ]);
  const model = bodyGltf.scene;
  const body: THREE.MeshStandardMaterial[] = [];
  dress(model, spec.bodyGlow, body);
  const props: LoadedHero['props'] = [];
  for (let i = 0; i < spec.props.length; i++) {
    const pSpec = spec.props[i];
    const mats: THREE.MeshStandardMaterial[] = [];
    dress(propGltfs[i].scene, pSpec.glow, mats);
    const bone = model.getObjectByName(pSpec.bone);
    if (!bone) throw new Error(`${spec.name} GLB has no ${pSpec.bone} bone`);
    bone.add(mountProp(propGltfs[i].scene, pSpec));
    props.push({ mats, glow: pSpec.glow });
  }
  const root = new THREE.Group();
  root.name = spec.name;
  root.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  root.visible = false;
  scene.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const acts = layerActions(mixer, bodyGltf.animations, spec);
  const anim = createHeroGlbAnim(spec);
  anim.init(acts[0].map((a) => a.getClip().duration));
  H[key] = {
    spec,
    anim,
    root,
    mixer,
    acts,
    body,
    props,
    restH: box.max.y - box.min.y,
    drawn: false,
    at: { x: 0, z: 0, speed: 0, id: -1 },
  };
}

/** Loads all skinned GLB heroes and their weapons/shields before warmUp so pipelines compile up front. */
export async function loadGlbHeroes(): Promise<void> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(GLB_HERO_KEYS.map((k) => loadOne(loader, k)));
}

/** Frame start (dt game s): clears drawn flags across all GLB heroes. */
export function glbHeroesBegin(dt: number): void {
  gdt = dt;
  for (const k of GLB_HERO_KEYS) {
    const h = H[k];
    if (h) h.drawn = false;
  }
}

function fillInput(s: Soldier, speed: number): void {
  inp.id = s.id;
  inp.alive = s.alive;
  inp.mode = s.mode;
  inp.mt = s.mt;
  inp.shotT = s.shotT;
  inp.cd = s.cd;
  inp.rate = s.def.rate;
  inp.hitT = s.hitT;
  inp.time = G.time;
  inp.speed = speed;
  inp.cast = s.alive && s.def.hero ? heroCastMode() : -1;
  inp.castT = heroCastTime();
}

/** Draws soldier `s` using its skinned GLB hero model at (x, y, z) facing `yaw`. */
export function glbHeroDraw(key: GlbHeroKey, s: Soldier, x: number, y: number, z: number, yaw: number): void {
  const h = H[key];
  if (!h || h.drawn) return;
  h.drawn = true;
  if (h.at.id !== s.id) {
    h.at.id = s.id;
    h.at.speed = 0;
  } else if (gdt > 0) {
    const v = Math.hypot(x - h.at.x, z - h.at.z) / gdt;
    h.at.speed += (v - h.at.speed) * Math.min(1, gdt * h.spec.speedEase);
  }
  h.at.x = x;
  h.at.z = z;
  const avatarMul = key === 'iron' && s.alive && G.hero.st.unbowed > 0 && hasPerk('avatar') ? PERK_VAL.avatar.scale : 1;
  h.root.position.set(x, y, z);
  h.root.rotation.y = yaw;
  h.root.scale.setScalar((h.spec.perSc * s.def.sc * avatarMul) / h.restH);
  fillInput(s, h.at.speed);
  h.anim.step(inp, gdt);
  for (let l = 0; l < h.acts.length; l++) {
    const row = h.acts[l];
    for (let i = 0; i < row.length; i++) {
      row[i].time = h.anim.t[i];
      row[i].setEffectiveWeight(h.anim.w[l][i]);
    }
  }
  h.mixer.update(0);
  const lift = 1 + (heroGlow() - HERO_VIEW.glow.idle) * h.spec.glowGain;
  for (const m of h.body) m.emissiveIntensity = h.spec.bodyGlow * lift;
  for (const p of h.props) for (const m of p.mats) m.emissiveIntensity = p.glow * lift;
}

/** Frame end: each GLB hero shows only if drawn this frame. */
export function glbHeroesEnd(): void {
  for (const k of GLB_HERO_KEYS) {
    const h = H[k];
    if (h) h.root.visible = h.drawn;
  }
}

/** Dev / tests: current clip state of GLB hero `key`, or null before it loads. */
export function glbHeroState(key: GlbHeroKey): { shown: boolean; clip: string; legs: string; t: number } | null {
  const h = H[key];
  if (!h) return null;
  return {
    shown: h.root.visible,
    clip: h.spec.clips[h.anim.cur],
    legs: h.spec.clips[h.anim.legs],
    t: h.anim.t[h.anim.cur],
  };
}
