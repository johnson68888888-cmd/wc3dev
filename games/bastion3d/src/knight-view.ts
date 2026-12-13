// Frost knight in the world (霜誓骑士, hero `lichking`): the mocap GLB with its greatsword on the right hand, posed each
// frame by knight-anim.ts from the soldier; drawn in place of a crowd figure. One knight is drawn per frame.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import knightUrl from './assets/models/frost-knight.glb?url';
import swordUrl from './assets/models/frost-sword.glb?url';
import { KNIGHT, KNIGHT_CLIPS } from './data/knight.ts';
import { HERO_VIEW } from './data/view-units.ts';
import { G } from './game-state.ts';
import { heroCastMode, heroCastTime, heroGlow } from './hero-view.ts';
import { KA, type KnightIn, knightAnimInit, knightAnimStep } from './knight-anim.ts';
import { scene } from './render.ts';
import type { Soldier } from './units.ts';

interface Loaded {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  /** [layer][clip] actions, paused: their times and weights are set per frame */
  acts: THREE.AnimationAction[][];
  body: THREE.MeshStandardMaterial[];
  sword: THREE.MeshStandardMaterial[];
  /** bind-pose height of the model, m */
  restH: number;
}
let K: Loaded | null = null;
let drawn = false;
let gdt = 0;
const at = { x: 0, z: 0, speed: 0, id: -1 };
const inp: KnightIn = {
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

/** Shadows both ways, both faces (the scan has thin shells), its glow; collects the materials. */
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

/** The greatsword's socket on the hand bone (data/knight.ts KNIGHT.sword). */
function socket(sword: THREE.Object3D): THREE.Group {
  const S = KNIGHT.sword;
  const blade = new THREE.Vector3(...S.blade).normalize();
  const flat = new THREE.Vector3(...S.flat).normalize();
  const edge = new THREE.Vector3().crossVectors(blade, flat).normalize();
  flat.crossVectors(edge, blade).normalize();
  const g = new THREE.Group();
  g.position.set(...S.pos);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(edge, blade, flat));
  g.scale.setScalar(S.scale);
  g.add(sword);
  return g;
}

/** Two paused actions per clip: the upper bones (KNIGHT.upper) and the rest, so a cast plays over walking legs. */
function layerActions(mixer: THREE.AnimationMixer, clips: THREE.AnimationClip[]): THREE.AnimationAction[][] {
  return [false, true].map((upper) =>
    KNIGHT_CLIPS.map((name) => {
      const clip = clips.find((c) => c.name === name);
      if (!clip) throw new Error(`frost knight GLB has no clip ${name}`);
      const tracks = clip.tracks.filter((t) => KNIGHT.upper.test(t.name) === upper);
      const act = mixer.clipAction(new THREE.AnimationClip(`${name}#${+upper}`, clip.duration, tracks));
      act.play();
      act.paused = true;
      return act;
    }),
  );
}

/** Loads the model and the sword (before warmUp, so their pipelines compile with the rest) and adds them hidden. */
export async function loadKnight(): Promise<void> {
  if (K) return;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [man, blade] = await Promise.all([loader.loadAsync(knightUrl), loader.loadAsync(swordUrl)]);
  const model = man.scene;
  const body: THREE.MeshStandardMaterial[] = [];
  const sword: THREE.MeshStandardMaterial[] = [];
  dress(model, KNIGHT.glow.body, body);
  dress(blade.scene, KNIGHT.glow.sword, sword);
  const hand = model.getObjectByName('hand_r');
  if (!hand) throw new Error('frost knight GLB has no hand_r bone');
  hand.add(socket(blade.scene));
  const root = new THREE.Group();
  root.name = 'frost-knight';
  root.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  root.visible = false;
  scene.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const acts = layerActions(mixer, man.animations);
  knightAnimInit(acts[0].map((a) => a.getClip().duration));
  K = { root, mixer, acts, body, sword, restH: box.max.y - box.min.y };
}

/** Frame start (gdt game s): nothing drawn yet. */
export function knightBegin(dt: number): void {
  drawn = false;
  gdt = dt;
}

function fillInput(s: Soldier): void {
  inp.id = s.id;
  inp.alive = s.alive;
  inp.mode = s.mode;
  inp.mt = s.mt;
  inp.shotT = s.shotT;
  inp.cd = s.cd;
  inp.rate = s.def.rate;
  inp.hitT = s.hitT;
  inp.time = G.time;
  inp.speed = at.speed;
  inp.cast = s.alive && s.def.hero ? heroCastMode() : -1;
  inp.castT = heroCastTime();
}

/** Draws soldier `s` as the knight at (x, y, z) facing `yaw` (interpolated), unless one is drawn this frame. */
export function knightDraw(s: Soldier, x: number, y: number, z: number, yaw: number): void {
  if (!K || drawn) return;
  drawn = true;
  if (at.id !== s.id) {
    at.id = s.id;
    at.speed = 0;
  } else if (gdt > 0) {
    const v = Math.hypot(x - at.x, z - at.z) / gdt;
    at.speed += (v - at.speed) * Math.min(1, gdt * KNIGHT.speedEase);
  }
  at.x = x;
  at.z = z;
  K.root.position.set(x, y, z);
  K.root.rotation.y = yaw;
  K.root.scale.setScalar((KNIGHT.perSc * s.def.sc) / K.restH);
  fillInput(s);
  knightAnimStep(inp, gdt);
  for (let l = 0; l < K.acts.length; l++) {
    const row = K.acts[l];
    for (let i = 0; i < row.length; i++) {
      row[i].time = KA.t[i];
      row[i].setEffectiveWeight(KA.w[l][i]);
    }
  }
  K.mixer.update(0);
  const lift = 1 + (heroGlow() - HERO_VIEW.glow.idle) * KNIGHT.glowGain;
  for (const m of K.body) m.emissiveIntensity = KNIGHT.glow.body * lift;
  for (const m of K.sword) m.emissiveIntensity = KNIGHT.glow.sword * lift;
}

/** Frame end: the model shows only if a knight was drawn. */
export function knightEnd(): void {
  if (K) K.root.visible = drawn;
}

/** Dev / tests: the knight's clips this frame, or null before the model loads. */
export function knightState(): { shown: boolean; clip: string; legs: string; t: number } | null {
  if (!K) return null;
  return { shown: K.root.visible, clip: KNIGHT_CLIPS[KA.cur], legs: KNIGHT_CLIPS[KA.legs], t: KA.t[KA.cur] };
}
