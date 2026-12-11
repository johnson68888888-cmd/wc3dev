// Boss rig: assembles body and limbs, blends poses (crossfade), leg IK, chain sway, footstep / breath hooks.
import { clamp, hypot, lerp } from '@wc3dev/core';
import { bakeRigid, V3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { type BossJoints, buildBossBody } from './body.ts';
import { RIG } from './data/anim.ts';
import { withDetail } from './detail.ts';
import { B_L1, B_L2, type BossArm, type BossLeg, buildArm, buildLeg } from './limbs.ts';
import type { BruteMats } from './mats.ts';
import {
  B_STRIDE,
  newPose,
  type Pose,
  poseAttack,
  poseCharge,
  poseDie,
  poseIdle,
  poseRoar,
  poseWalk,
} from './poses.ts';

export type BruteAct = 'idle' | 'walk' | 'attack' | 'roar' | 'charge' | 'die';
type Uniform = THREE.UniformNode<'float', number>;
/** Shared inputs: `uTime` (seconds) drives idle sway and chains; the rig writes rage into `uRage`. */
export interface BruteRigOpts {
  mats: BruteMats;
  uTime: Uniform;
  uRage: Uniform;
  /** Segment-count factor of the model's geometry (default 1; 0.5 ≈ a quarter of the triangles, for distant views). */
  detail?: number;
}

/** Look-only callbacks with world positions (reused vectors: copy to keep); gameplay moments are sim events. */
export interface BossEvents {
  step(p: THREE.Vector3): void;
  breath(p: THREE.Vector3, fwd: THREE.Vector3): void;
}
interface Clip {
  name: BruteAct;
  t: number;
}
const _t = new V3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _w1 = new V3();
const _fwd = new V3();

/** The boss model and its animation state: play() starts an act, update() runs per frame. Add `root` to the scene. */
export class BruteRig {
  readonly root = new THREE.Group();
  /** Extra rage glow while hit; the view decays it. */
  hurt = 0;
  private readonly J: BossJoints;
  private readonly eyeLight: THREE.PointLight;
  private readonly chains: THREE.Group[] = [];
  /** The baked skinned meshes, one per material. */
  private parts: THREE.SkinnedMesh[] = [];
  private readonly armL: BossArm;
  private readonly armR: BossArm;
  private readonly legL: BossLeg;
  private readonly legR: BossLeg;
  private cur: Clip = { name: 'idle', t: 0 };
  private prev: Clip | null = null;
  /** crossfade weight from prev to cur, 0..1 */
  private w = 1;
  private fade: number = RIG.fade.other;
  private phase = 0;
  private readonly poseA = newPose();
  private readonly poseB = newPose();
  private readonly M: BruteMats;
  /** walk-cycle weight of the last update, 0..1 */
  walkW = 0;

  private readonly ev: BossEvents;
  private readonly o: BruteRigOpts;

  constructor(ev: BossEvents, o: BruteRigOpts) {
    this.ev = ev;
    this.o = o;
    this.M = o.mats;
    const b = withDetail(o.detail ?? 1, () => {
      const { J, eyeLight } = buildBossBody(this.M, this.root);
      const arms = [buildArm(this.M, J.spine, 1, this.chains), buildArm(this.M, J.spine, -1, this.chains)] as const;
      return { J, eyeLight, arms, legs: [buildLeg(this.M, J.hips, 1), buildLeg(this.M, J.hips, -1)] as const };
    });
    this.J = b.J;
    this.eyeLight = b.eyeLight;
    [this.armL, this.armR] = b.arms;
    [this.legL, this.legR] = b.legs;
    this.bake();
    this.update(0, 0);
  }

  /** One skinned mesh per material, each part bound to its joint (~160 parts -> ~9 draw calls per pass). */
  private bake(): void {
    const limbs = [this.armL, this.armR].flatMap((a) => [a.sh, a.el, a.wr, a.thumb, ...a.fingers]);
    const legs = [this.legL, this.legR].flatMap((l) => [l.th, l.kn, l.an]);
    const moving = new Set<THREE.Object3D>([...Object.values(this.J), ...limbs, ...legs, ...this.chains]);
    this.parts = bakeRigid(this.root, moving);
  }

  /**
   * Whether the model is drawn. Hide the rig with this, not `root.visible`: the eye light stays in the scene (off),
   * since showing or hiding a light changes the scene's light set and recompiles every lit pipeline.
   */
  get shown(): boolean {
    return this.parts[0]?.visible ?? false;
  }
  set shown(on: boolean) {
    for (const m of this.parts) m.visible = on;
    if (!on) this.eyeLight.intensity = 0;
  }

  /** Starts an action with a crossfade; repeating looping / terminal acts keeps them running. */
  play(name: BruteAct): void {
    if (this.cur.name === name && (name === 'idle' || name === 'walk' || name === 'charge' || name === 'die')) return;
    this.prev = this.cur;
    this.cur = { name, t: 0 };
    this.w = 0;
    this.fade = name === 'attack' || name === 'die' ? RIG.fade.attack : RIG.fade.other;
  }

  /** Current act and its running time (s). */
  get act(): BruteAct {
    return this.cur.name;
  }
  get actT(): number {
    return this.cur.t;
  }
  /** Restarts the current act from its first frame. */
  restart(): void {
    this.cur.t = 0;
  }
  /** World position midway between the wrists (where a two-handed slam lands). */
  hands(out: THREE.Vector3): THREE.Vector3 {
    this.armL.wr.getWorldPosition(out);
    this.armR.wr.getWorldPosition(_w1);
    return out.add(_w1).multiplyScalar(0.5);
  }

  /** `moved` = distance travelled since the last update (drives the walk cycle). */
  update(dt: number, moved: number): void {
    const cur = this.cur;
    const prev = this.prev;
    cur.t += dt;
    if (prev) prev.t += dt;
    this.w = Math.min(1, this.w + dt / this.fade);
    const we = this.w * this.w * (3 - 2 * this.w);
    const isStep = (n: BruteAct): boolean => n === 'walk' || n === 'charge';
    const walkW = (isStep(cur.name) ? we : 0) + (prev && isStep(prev.name) ? 1 - we : 0);
    this.walkW = walkW;
    const prevPhase = this.phase;
    if (walkW > 0) this.phase += moved / (2 * B_STRIDE);
    const P = this.evalPose(cur, this.poseB);
    if (prev && this.w < 1) mixPose(this.evalPose(prev, this.poseA), P, we);
    if (this.w >= 1) this.prev = null;
    this.applyPose(P);
    swayChains(this.chains, this.root.rotation.y, this.o.uTime.value);
    if (walkW > RIG.stepWalkW && Math.floor(this.phase * 2) > Math.floor(prevPhase * 2)) {
      const left = Math.floor(this.phase * 2) % 2 === 0;
      (left ? this.legL : this.legR).an.getWorldPosition(_w1);
      _w1.y = 0;
      this.ev.step(_w1);
    }
    if (cur.name === 'roar' && cur.t > RIG.breathFrom && cur.t < RIG.breathTo) breath(this.J.jaw, this.J.head, this.ev);
  }

  private evalPose(c: Clip, out: Pose): Pose {
    if (c.name === 'walk') poseWalk(out, this.phase % 1);
    else if (c.name === 'charge') poseCharge(out, this.phase % 1);
    else if (c.name === 'attack') poseAttack(out, c.t);
    else if (c.name === 'roar') poseRoar(out, c.t);
    else if (c.name === 'die') poseDie(out, c.t);
    else poseIdle(out, this.o.uTime.value);
    return out;
  }

  private applyPose(P: Pose): void {
    const J = this.J;
    J.hips.position.set(P.hipsX, P.hipsY, 0);
    J.hips.rotation.set(P.hipsRx, P.hipsRy, P.hipsRz);
    J.spine.rotation.set(P.spineX, P.spineY, P.spineZ);
    J.neck.rotation.set(P.neckX, P.neckY, 0);
    J.head.rotation.set(P.headX, P.headY, P.headZ);
    J.jaw.rotation.x = P.jaw;
    applyArm(this.armL, P.shLX, P.shLY, P.shLZ, P.elLX, P.wrLX, P.gripL);
    applyArm(this.armR, P.shRX, P.shRY, P.shRZ, P.elRX, P.wrRX, P.gripR);
    this.root.updateMatrixWorld(true);
    this.legIK(this.legL, P.fLx, P.fLy, P.fLz, P.hipsRx);
    this.legIK(this.legR, P.fRx, P.fRy, P.fRz, P.hipsRx);
    const M = this.M;
    this.o.uRage.value = P.rage + this.hurt;
    const { pus, eyeLight, eye } = RIG;
    M.pus.emissiveIntensity = pus.base + pus.rage * P.rage + pus.pulse * Math.sin(this.o.uTime.value * pus.freq);
    this.eyeLight.intensity = this.shown && this.cur.name !== 'die' ? eyeLight.base + eyeLight.rage * P.rage : 0;
    const [r, g, b] = eye.base;
    const [rr, rg, rb] = eye.rage;
    M.eye.emissive.setRGB(r + rr * P.rage, g + rg * P.rage, b + rb * P.rage);
  }

  /** Two-bone IK: foot target (root space) -> thigh, knee and ankle angles; the ankle keeps the foot level. */
  private legIK(leg: BossLeg, fx: number, fy: number, fz: number, hipsRx: number): void {
    _t.set(fx, fy, fz);
    this.root.localToWorld(_t);
    this.J.hips.worldToLocal(_t);
    _t.sub(leg.th.position);
    const dx = _t.x;
    const dy = _t.y;
    const dz = _t.z;
    const rz = Math.atan2(dx, -dy);
    const h = hypot(dx, dy);
    const d = Math.min(hypot(h, dz), B_L1 + B_L2 - 0.002);
    const t0 = Math.atan2(-dz, h);
    const a = Math.acos(clamp((B_L1 * B_L1 + d * d - B_L2 * B_L2) / (2 * B_L1 * d), -1, 1));
    const b = Math.acos(clamp((B_L1 * B_L1 + B_L2 * B_L2 - d * d) / (2 * B_L1 * B_L2), -1, 1));
    leg.th.rotation.set(t0 - a, 0, rz);
    leg.kn.rotation.set(Math.PI - b, 0, 0);
    leg.an.rotation.set(-(hipsRx + t0 - a + Math.PI - b), 0, -rz * 0.8);
  }
}

/** Blends `a` into `b` in place: b = lerp(a, b, w). */
function mixPose(a: Pose, b: Pose, w: number): void {
  for (const k in b) {
    const key = k as keyof Pose;
    b[key] = lerp(a[key], b[key], w);
  }
}
function applyArm(A: BossArm, x: number, y: number, z: number, el: number, wr: number, grip: number): void {
  A.sh.rotation.set(x, y, z);
  A.el.rotation.x = el;
  A.wr.rotation.x = wr;
  for (let i = 0; i < A.fingers.length; i++) A.fingers[i].rotation.x = -grip * (1.0 + 0.12 * i);
  A.thumb.rotation.x = 0.6 - grip * 0.7;
}
/** Wrist chains hang in world space with a slow swing. */
function swayChains(chains: THREE.Group[], yaw: number, t: number): void {
  for (const ch of chains) {
    ch.parent?.getWorldQuaternion(_q1);
    const ph = ch.userData.ph as number;
    _e.set(Math.sin(t * 1.3 + ph) * 0.12, yaw, Math.cos(t * 1.1 + ph) * 0.1);
    _q2.setFromEuler(_e);
    ch.quaternion.copy(_q1.invert().multiply(_q2));
  }
}
/** Breath puffs from the open jaw while roaring. */
function breath(jaw: THREE.Group, head: THREE.Group, ev: BossEvents): void {
  jaw.getWorldPosition(_w1);
  head.getWorldDirection(_fwd);
  _w1.addScaledVector(_fwd, RIG.breathAhead);
  _w1.y -= RIG.breathDrop;
  ev.breath(_w1, _fwd);
}
