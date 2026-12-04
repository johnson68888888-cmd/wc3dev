// Boss rig: assembles body and limbs, blends poses (crossfade), leg IK, chain sway, footstep / breath hooks.
import * as THREE from 'three';
import { clamp, lerp } from '@wc3dev/core';
import { V3 } from '@wc3dev/procgeo';
import { M } from './materials.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';
import type { BossAct } from './boss.ts';
import { type BossJoints, buildBossBody } from './boss-body.ts';
import { B_L1, B_L2, type BossArm, type BossLeg, buildArm, buildLeg } from './boss-limbs.ts';
import { B_STRIDE, newPose, type Pose, poseAttack, poseIdle, poseRoar, poseWalk } from './boss-poses.ts';

/** Look-only callbacks with world positions (reused vectors: copy to keep); gameplay moments are sim events. */
export interface BossEvents {
  step(p: THREE.Vector3): void;
  breath(p: THREE.Vector3, fwd: THREE.Vector3): void;
}
interface Clip {
  name: BossAct;
  t: number;
}
const _t = new V3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _w1 = new V3();
const _fwd = new V3();
const T = (): number => GU.uTime.value;

/** The boss model and its animation state; the view calls play() when the sim picks a new act and update() per frame. */
export class BossRig {
  readonly root = new THREE.Group();
  /** Extra rage glow while hit; the view decays it. */
  hurt = 0;
  private readonly J: BossJoints;
  private readonly eyeLight: THREE.PointLight;
  private readonly chains: THREE.Group[] = [];
  private readonly armL: BossArm;
  private readonly armR: BossArm;
  private readonly legL: BossLeg;
  private readonly legR: BossLeg;
  private cur: Clip = { name: 'idle', t: 0 };
  private prev: Clip | null = null;
  /** crossfade weight from prev to cur, 0..1 */
  private w = 1;
  private fade = 0.35;
  private phase = 0;
  private readonly poseA = newPose();
  private readonly poseB = newPose();

  constructor(private readonly ev: BossEvents) {
    scene.add(this.root);
    this.root.visible = false;
    const { J, eyeLight } = buildBossBody(this.root);
    this.J = J;
    this.eyeLight = eyeLight;
    this.armL = buildArm(J.spine, 1, this.chains);
    this.armR = buildArm(J.spine, -1, this.chains);
    this.legL = buildLeg(J.hips, 1);
    this.legR = buildLeg(J.hips, -1);
    this.update(0, 0);
  }

  /** Starts an action with a crossfade; repeating idle / walk keeps it running. */
  play(name: BossAct): void {
    if (this.cur.name === name && (name === 'idle' || name === 'walk')) return;
    this.prev = this.cur;
    this.cur = { name, t: 0 };
    this.w = 0;
    this.fade = name === 'attack' ? 0.25 : 0.4;
  }

  /** `moved` = distance travelled since the last update (drives the walk cycle). */
  update(dt: number, moved: number): void {
    const cur = this.cur;
    const prev = this.prev;
    cur.t += dt;
    if (prev) prev.t += dt;
    this.w = Math.min(1, this.w + dt / this.fade);
    const we = this.w * this.w * (3 - 2 * this.w);
    const walkW = (cur.name === 'walk' ? we : 0) + (prev?.name === 'walk' ? 1 - we : 0);
    const prevPhase = this.phase;
    if (walkW > 0) this.phase += moved / (2 * B_STRIDE);
    const P = this.evalPose(cur, this.poseB);
    if (prev && this.w < 1) mixPose(this.evalPose(prev, this.poseA), P, we);
    if (this.w >= 1) this.prev = null;
    this.applyPose(P);
    swayChains(this.chains, this.root.rotation.y);
    if (walkW > 0.6 && Math.floor(this.phase * 2) > Math.floor(prevPhase * 2)) {
      const left = Math.floor(this.phase * 2) % 2 === 0;
      (left ? this.legL : this.legR).an.getWorldPosition(_w1);
      _w1.y = 0;
      this.ev.step(_w1);
    }
    if (cur.name === 'roar' && cur.t > 0.5 && cur.t < 2.2) breath(this.J.jaw, this.J.head, this.ev);
  }

  private evalPose(c: Clip, out: Pose): Pose {
    if (c.name === 'walk') poseWalk(out, this.phase % 1);
    else if (c.name === 'attack') poseAttack(out, c.t);
    else if (c.name === 'roar') poseRoar(out, c.t);
    else poseIdle(out, T());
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
    GU.uRage.value = P.rage + this.hurt;
    M.pus.emissiveIntensity = 0.7 + 1.8 * P.rage + 0.3 * Math.sin(T() * 3);
    this.eyeLight.intensity = 2.5 + 6 * P.rage;
    M.eye.color.setRGB(7 + 6 * P.rage, 2.4 + 2 * P.rage, 0.4);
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
    const h = Math.hypot(dx, dy);
    const d = Math.min(Math.hypot(h, dz), B_L1 + B_L2 - 0.002);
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
  for (let i = 0; i < A.fingers.length; i++) (A.fingers[i] as THREE.Group).rotation.x = -grip * (1.0 + 0.12 * i);
  A.thumb.rotation.x = 0.6 - grip * 0.7;
}
/** Wrist chains hang in world space with a slow swing. */
function swayChains(chains: THREE.Group[], yaw: number): void {
  for (const ch of chains) {
    ch.parent?.getWorldQuaternion(_q1);
    const ph = ch.userData.ph as number;
    _e.set(Math.sin(T() * 1.3 + ph) * 0.12, yaw, Math.cos(T() * 1.1 + ph) * 0.1);
    _q2.setFromEuler(_e);
    ch.quaternion.copy(_q1.invert().multiply(_q2));
  }
}
/** Breath puffs from the open jaw while roaring. */
function breath(jaw: THREE.Group, head: THREE.Group, ev: BossEvents): void {
  jaw.getWorldPosition(_w1);
  head.getWorldDirection(_fwd);
  _w1.addScaledVector(_fwd, 0.75);
  _w1.y -= 0.1;
  ev.breath(_w1, _fwd);
}
