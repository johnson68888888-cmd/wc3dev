// Boss view: skinned Plague King GLB (65-joint rig sharing hero pipelines), synced mocap acts, footsteps, breath, fall.
import { clamp, hypot, lerp, lerpAngle } from '@wc3dev/core';
import { jet } from '@wc3dev/render';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import plagueKingUrl from '../assets/models/plague-king.glb?url';
import { slamAt, thumpAt } from '../audio/sound-at.ts';
import { BOSS_GLB } from '../data/boss-glb.ts';
import { BOSS_FX, BREATH } from '../data/fx.ts';
import { BOSS_DEF } from '../data/zombies.ts';
import { fxShock } from '../fx/fx.ts';
import { FX, fxDust, R } from '../fx/particles.ts';
import { shapeClips } from '../heroes/clip-motion.ts';
import { forgeSurface } from '../heroes/hero-mat.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { updateBossMeter } from '../hud/boss-meter.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { bossIndex } from './boss.ts';
import { BOSS } from './boss-state.ts';

type BossViewAct = 'idle' | 'walk' | 'charge' | 'attack' | 'roar' | 'die';

const CLIP_OF: Readonly<Record<BossViewAct, string>> = {
  idle: 'Idle',
  walk: 'Walk',
  charge: 'Charge',
  attack: 'Attack',
  roar: 'Roar',
  die: 'Die',
};

const { step: STEP, hurt: HURT, fall: FALL } = BOSS_FX;
const _p = new THREE.Vector3();
const _fwd = new THREE.Vector3();

class PlagueKingView {
  readonly root = new THREE.Group();
  act: BossViewAct = 'idle';
  hurt = 0;
  private mixer: THREE.AnimationMixer | null = null;
  private readonly actions: Partial<Record<BossViewAct, THREE.AnimationAction>> = {};
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private headBone: THREE.Object3D | null = null;
  private footL: THREE.Object3D | null = null;
  private footR: THREE.Object3D | null = null;
  private actT = 0;
  private prevPhase = 0;

  constructor() {
    this.root.name = 'plague-king';
    this.root.visible = false;
    scene.add(this.root);
  }

  get shown(): boolean {
    return this.root.visible;
  }
  set shown(on: boolean) {
    this.root.visible = on;
  }

  /** Attaches the loaded 65-joint GLB model once before warmUp so its pipelines compile up front. */
  mount(gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] }): void {
    shapeClips(gltf.animations, 'king');
    const model = gltf.scene;
    registerPortrait('king', model, gltf.animations);
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      const mat = forgeSurface(m, new THREE.Color(0), false).m;
      mat.side = THREE.DoubleSide;
      mat.emissiveIntensity = BOSS_GLB.glow;
      this.mats.push(mat);
    });
    padRig(model);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const restH = Math.max(0.1, box.max.y - box.min.y);
    model.scale.setScalar(BOSS_GLB.height / restH);
    this.root.add(model);
    this.headBone = model.getObjectByName('head') ?? null;
    this.footL = model.getObjectByName('foot_l') ?? null;
    this.footR = model.getObjectByName('foot_r') ?? null;
    this.mixer = new THREE.AnimationMixer(model);
    for (const [k, clipName] of Object.entries(CLIP_OF) as [BossViewAct, string][]) {
      const clip = gltf.animations.find((c) => c.name === clipName);
      if (!clip) throw new Error(`plague-king GLB has no clip ${clipName}`);
      const a = this.mixer.clipAction(clip);
      const once = k === 'attack' || k === 'roar' || k === 'die';
      a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Number.POSITIVE_INFINITY);
      a.clampWhenFinished = once;
      this.actions[k] = a;
    }
    this.applyAct(this.act, 0);
    this.mixer.update(0);
  }

  /** Starts an act with crossfade; repeating looping or terminal acts keeps them running. */
  play(name: BossViewAct): void {
    if (this.act === name && (name === 'idle' || name === 'walk' || name === 'charge' || name === 'die')) return;
    const fade =
      name === 'die'
        ? BOSS_GLB.fade.die
        : name === 'attack' || name === 'roar'
          ? BOSS_GLB.fade.act
          : BOSS_GLB.fade.walk;
    this.act = name;
    this.actT = 0;
    this.prevPhase = 0;
    this.applyAct(name, fade);
  }

  private applyAct(name: BossViewAct, fade: number): void {
    const next = this.actions[name];
    if (!next) return;
    const dur = next.getClip().duration;
    next.timeScale = name === 'attack' ? dur / BOSS_DEF.attackDur : name === 'roar' ? dur / BOSS_DEF.roarDur : 1;
    for (const [k, a] of Object.entries(this.actions) as [BossViewAct, THREE.AnimationAction][]) {
      if (k === name || !a.isRunning()) continue;
      if (fade > 0) a.fadeOut(fade);
      else a.stop();
    }
    next.reset().setEffectiveWeight(1);
    if (fade > 0) next.fadeIn(fade);
    next.play();
  }

  /** Advances skeletal mixer, stride-matched speed, footstep stomps, mouth plague breath, and rage/hit glow. */
  update(dt: number, moved: number, fraction = 0): void {
    const rage = BOSS.phase >= 3 ? 1 : 0;
    GU.uRage.value = rage;
    this.updateLook(rage);
    if (!this.mixer || dt <= 0) return;
    this.actT += dt;
    const cur = this.actions[this.act];
    if (cur && (this.act === 'walk' || this.act === 'charge')) {
      const cfg = this.act === 'charge' ? BOSS_GLB.charge : BOSS_GLB.walk;
      cur.timeScale = clamp(moved / dt / cfg.natural, cfg.min, cfg.max);
    }
    if (cur && this.act === 'attack') {
      cur.time = Math.max(0, Math.min(BOSS_DEF.attackDur, BOSS.t + fraction) - dt) * cur.timeScale;
    }
    this.mixer.update(dt);
    if (cur && (this.act === 'walk' || this.act === 'charge')) this.emitSteps(cur);
    if (this.act === 'roar') this.emitBreath();
  }

  private updateLook(rage: number): void {
    const pulse = rage ? 1 + Math.sin(G.time * BOSS_GLB.ragePulseHz) * BOSS_GLB.ragePulse : 0;
    const glow = BOSS_GLB.glow + rage * BOSS_GLB.rageGlow * pulse + this.hurt * BOSS_GLB.hurtGlow;
    const h = clamp(this.hurt / HURT.flash, 0, 1);
    const rt = BOSS_GLB.rageTint;
    const ht = BOSS_GLB.hurtTint;
    const r = lerp(lerp(1, rt[0], rage), ht[0], h);
    const g = lerp(lerp(1, rt[1], rage), ht[1], h);
    const b = lerp(lerp(1, rt[2], rage), ht[2], h);
    for (const m of this.mats) {
      m.emissiveIntensity = glow;
      m.color.setRGB(r, g, b);
    }
  }

  private emitSteps(act: THREE.AnimationAction): void {
    const dur = act.getClip().duration || 1;
    const phase = (((act.time % dur) + dur) % dur) / dur;
    const prev = this.prevPhase;
    this.prevPhase = phase;
    for (let k = 0; k < BOSS_GLB.stepPhases.length; k++) {
      const mark = BOSS_GLB.stepPhases[k];
      const hit = prev <= phase ? prev < mark && phase >= mark : prev < mark || phase >= mark;
      if (!hit) continue;
      const bone = k === 0 ? this.footL : this.footR;
      if (bone) bone.getWorldPosition(_p);
      else _p.copy(this.root.position);
      fxDust(_p.x, _p.z, STEP.dust, STEP.spd, STEP.size);
      thumpAt(_p.x, _p.z, STEP.thump);
      if (inView(_p.x, _p.z, STEP.seen)) camShake(STEP.shake);
    }
  }

  private emitBreath(): void {
    const br = BOSS_GLB.breath;
    if (this.actT < br.from || this.actT > br.until || R() >= BREATH.odds) return;
    const yaw = this.root.rotation.y;
    _fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    if (this.headBone) {
      this.headBone.getWorldPosition(_p);
      _p.x += _fwd.x * br.headFwd;
      _p.y += br.headUp;
      _p.z += _fwd.z * br.headFwd;
    } else {
      _p.set(
        this.root.position.x + _fwd.x * br.fallbackFwd,
        this.root.position.y + br.fallbackY,
        this.root.position.z + _fwd.z * br.fallbackFwd,
      );
    }
    jet(FX.breath, _p.x, _p.y, _p.z, _fwd.x, 0, _fwd.z, 1, BREATH.jet);
  }
}

export const boss = new PlagueKingView();

let loaded: Promise<void> | null = null;
/** Loads the Plague King boss GLB once before warmUp so its skinned pipeline compiles with the heroes. */
export function loadBossGlb(): Promise<void> {
  loaded ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(plagueKingUrl)
    .then((gltf) => boss.mount(gltf));
  return loaded;
}

const V = { seq: -1, deadT: 0, fell: false, x: 0, z: 0 };

/** Per display frame; `dt` 0 while paused, `a` = loop.alpha. */
export function bossView(dt: number, a: number): void {
  const i = bossIndex();
  const alive = i >= 0 && Z.state[i] !== ZSTATE.dying;
  updateBossMeter(i, alive);
  if (G.bossId < 0) {
    boss.shown = false;
    V.seq = BOSS.seq;
    return;
  }
  if (V.seq !== BOSS.seq) {
    V.seq = BOSS.seq;
    boss.play(BOSS.chargeT > 0 ? 'charge' : BOSS.act);
  } else if (alive && BOSS.chargeT > 0 && boss.act !== 'charge') {
    boss.play('charge');
  } else if (alive && BOSS.chargeT <= 0 && boss.act === 'charge') {
    boss.play(BOSS.act);
  }
  if (alive && zHiddenByFog(i)) boss.shown = false;
  else if (alive) follow(i, dt, a);
  else if (G.bossDead) fall(dt);
}

function follow(i: number, dt: number, a: number): void {
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  if (!boss.shown) {
    boss.shown = true;
    boss.root.rotation.set(0, 0, 0);
    V.deadT = 0;
    V.fell = false;
    V.x = x;
    V.z = z;
  }
  const moved = hypot(x - V.x, z - V.z);
  V.x = x;
  V.z = z;
  boss.root.position.set(x, groundY(x, z), z);
  boss.root.rotation.y = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  boss.update(dt, moved, a / SIM_HZ);
  boss.hurt = Math.max(0, boss.hurt - dt * HURT.fade);
  if (G.time - Z.hitT[i] < HURT.window) boss.hurt = HURT.flash;
}

function fall(dt: number): void {
  if (!boss.shown) return;
  if (boss.act !== 'die') boss.play('die');
  boss.hurt = 0;
  boss.update(dt, 0);
  V.deadT += dt;
  const t = V.deadT;
  const p = boss.root.position;
  p.y = groundY(p.x, p.z) - Math.max(0, t - BOSS_GLB.die.sinkAt) * BOSS_GLB.die.sink;
  if (t < FALL.dustUntil && R() < FALL.dustOdds) {
    const { n, spd, size } = FALL.dust;
    fxDust(p.x + (R() - 0.5) * FALL.dustArea, p.z + (R() - 0.5) * FALL.dustArea, n, spd, size);
  }
  if (t > BOSS_GLB.die.slamAt && !V.fell) slam(p);
  if (t > FALL.hideAt) boss.shown = false;
}

function slam(p: THREE.Vector3): void {
  V.fell = true;
  const yaw = boss.root.rotation.y;
  const x = p.x - Math.sin(yaw) * FALL.slamBack;
  const z = p.z - Math.cos(yaw) * FALL.slamBack;
  const { n, spd, size, life } = FALL.slamDust;
  fxShock(x, z, FALL.shock, false);
  fxDust(x, z, n, spd, size, life);
  camShake(FALL.slamShake);
  slamAt(x, z);
}
