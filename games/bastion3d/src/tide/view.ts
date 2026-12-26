// The court on screen: bodies with their weapons, the leviathan, thrown spears, the veil, and all their water.
import { lerp, lerpAngle } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { speechAt } from '../audio/battle.ts';
import { courtAt } from '../audio/sound-at.ts';
import { MIX } from '../data/battle-sound.ts';
import { COURT_SCALE, COURT_STATS } from '../data/court-wild.ts';
import { COURT, courtClip, WHALE, whaleAt } from '../data/tide.ts';
import { courtContact, courtSoundDue } from '../data/tide-sound.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { CAM, camShake } from '../render/camera.ts';
import { scene } from '../render/render.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { addGuestView } from '../units/guest-view.ts';
import { groundY } from '../world/heights.ts';
import { drawTide } from './casts.ts';
import { type Cast, type Member, type Splash, TIDES } from './court.ts';
import { tideModel } from './files.ts';
import { Footfalls } from './footfalls.ts';
import { TideRig } from './rig.ts';
import { Spray } from './spray.ts';
import { Veil } from './veil.ts';
import { foot, marks, splashes, trail } from './view-water.ts';
import { LOCK } from './whale-show.ts';

const FADE = 0.16;
const HURT = 0.5;
const SPEARS = 6;
const UP = new T.Vector3(0, 1, 0);

interface Shown {
  rig: TideRig;
  /** Metres walked, and where it was last. */
  walked: number;
  x: number;
  z: number;
  /** Second of the move up to which it has been heard. */
  heard: number;
}

/** What a splash weighs. The missile, veil and mine land at the site of the splash. */
function landed(e: Splash): number {
  const sound = courtContact(e.by, e.kind, e.n);
  if (sound) courtAt(e.x, e.z, sound);
  if (e.kind === 'burst') return 0.07 * e.n;
  if (e.kind !== 'boom') return 0;
  return 0.09 * e.n;
}

export class CourtView {
  readonly group = new T.Group();
  readonly spray = new Spray();
  private readonly falls = new Footfalls();
  /** Middle of the ground that keeps its water. */
  readonly focus = { x: 0, z: 0 };
  /** Effects may be switched off to measure them. */
  effects = true;
  /** Whether anything `r` metres wide at (x, z) can be seen. */
  sees = (_x: number, _z: number, _r: number): boolean => true;
  /** Draws what stands about them; returns whether any of it is in the picture. */
  stage = (_view: CourtView, _dt: number): boolean => true;
  private readonly bodies = new Map<Member, Shown>();
  private readonly idle: TideRig[] = [];
  private readonly spears: T.Object3D[] = [];
  private readonly veils: Veil[];
  private whale: TideRig | undefined;
  private seen = 0;
  private readonly way = new T.Vector3();
  private readonly at = { along: 0, up: 0, pitch: 0 };

  constructor() {
    this.veils = [new Veil(this.spray.time), new Veil(this.spray.time)];
    this.group.add(this.spray.group, ...this.veils.map((v) => v.mesh));
    for (let k = 0; k < SPEARS; k++) {
      const spear = tideModel('W4').scene.clone();
      spear.visible = false;
      this.spears.push(spear);
      this.group.add(spear);
    }
    scene.add(this.group);
    addGuestView((gdt, a) => this.frame(gdt, a));
  }
  /** Bodies made ahead, so that nobody's first step waits for one. */
  prepare(ids: readonly string[]): void {
    for (const id of ids) this.idle.push(this.make(id));
    this.whale = this.make('V2');
  }
  private make(id: string): TideRig {
    const rig = new TideRig(id);
    rig.root.rotation.order = 'YZX';
    rig.root.visible = false;
    rig.root.scale.setScalar(COURT_SCALE[id] ?? 1);
    this.group.add(rig.root);
    return rig;
  }

  /** Bodies of those who are gone wait for the next. */
  private retire(): void {
    for (const [m, shown] of this.bodies) {
      if (TIDES.members.includes(m)) continue;
      shown.rig.root.visible = false;
      this.idle.push(shown.rig);
      this.bodies.delete(m);
    }
  }
  private frame(gdt: number, a: number): void {
    // the lab has left the court's page
    if (this.group.parent?.visible === false) return;
    const lag = (1 - a) / SIM_HZ;
    const { spray, group } = this;
    const busy = this.stage(this, gdt) || TIDES.casts.length > 0 || TIDES.members.some((m) => this.near(m));
    if (!busy && !group.visible) return;
    group.visible = busy;
    spray.begin(G.time - lag, gdt, this.focus.x, this.focus.z);
    this.retire();
    this.crew(gdt, a, lag);
    this.missiles(lag);
    this.leviathan(lag, gdt);
    if (this.effects) {
      for (const c of TIDES.casts) if (this.shows(c)) drawTide(spray, c, lag);
      splashes(spray, lag, (e) => this.sees(e.x, e.z, 6));
      marks(spray, lag);
      this.falls.draw(spray, G.time - lag);
    }
    this.feel();
    spray.end();
  }

  private crew(gdt: number, a: number, lag: number): void {
    for (const v of this.veils) v.mesh.visible = false;
    let veil = 0;
    for (const m of TIDES.members) {
      const at = this.body(m, gdt, a, lag);
      if (!at) continue;
      const [x, z] = at;
      if (m.veil > 0 && veil < this.veils.length) {
        this.veils[veil++].show(m, x, z, lag);
        foot(this.spray, x, z);
      }
    }
  }
  private near(m: Member): boolean {
    return this.sees(m.s.x, m.s.z, 9);
  }
  private shows(c: Cast): boolean {
    return this.sees(c.x, c.z, 24) || this.near(c.by);
  }
  /** Where it stands, or nothing when it is out of sight. */
  private body(m: Member, gdt: number, a: number, lag: number): [number, number] | undefined {
    const { s } = m;
    let shown = this.bodies.get(m);
    if (!this.near(m)) {
      if (shown) shown.rig.root.visible = false;
      return;
    }
    if (!shown) {
      const k = this.idle.findIndex((r) => r.id === m.id);
      const rig = k >= 0 ? this.idle.splice(k, 1)[0] : this.make(m.id);
      rig.forget();
      shown = { rig, walked: s.id * 0.37, x: s.x, z: s.z, heard: m.t };
      this.bodies.set(m, shown);
    }
    const { rig } = shown;
    const x = lerp(s.px, s.x, a);
    const z = lerp(s.pz, s.z, a);
    const was = shown.walked;
    shown.walked += Math.hypot(x - shown.x, z - shown.z);
    if (m.id === 'T1' && this.effects && s.mode === ANIM.move && !m.move && !m.dead)
      this.falls.walk(was, shown.walked, x, z, s.yaw, G.time - lag);
    shown.x = x;
    shown.z = z;
    const y = groundY(x, z);
    const { sc: height, body } = COURT_STATS[m.id];
    // the fallen sink once they have lain a while
    const sink = Math.max(0, m.dead - courtClip(m.id, 'Death').seconds - 1.6) * 0.9;
    rig.root.visible = sink < height;
    rig.root.position.set(x, y - sink, z);
    rig.root.rotation.y = lerpAngle(s.pyaw, s.yaw, a) - Math.PI / 2;
    this.pose(m, shown, gdt, lag);
    this.sound(m, shown, x, z);
    rig.detail(CAM.dist > 62);
    if (rig.arm) rig.arm.visible = !(m.id === 'HB' && m.thrown);
    if (!m.dead) {
      blobPush(x, y, z, body * 1.25);
      hpPush(x, y + height + 0.45, z, 0.9 + body * 1.5, Math.max(0, s.hp / s.def.hp));
      if (this.effects) trail(this.spray, m, x, z);
    }
    return [x, z];
  }
  private pose(m: Member, { rig, walked }: Shown, gdt: number, lag: number): void {
    const { s } = m;
    if (m.dead) rig.play('Death', m.dead - lag, gdt, 0.12);
    else if (m.move) rig.play(m.clip, m.t - lag, gdt, m.move === 'blow' ? 0.1 : FADE);
    else if (m.hurt < HURT && s.mode !== ANIM.move) rig.play('Hurt', m.hurt - lag, gdt, 0.06);
    else if (s.mode === ANIM.move) {
      const { stride = 1, seconds } = courtClip(m.id, 'Walk');
      rig.play('Walk', (walked / (stride * (COURT_SCALE[m.id] ?? 1))) * seconds, gdt, FADE, true);
    } else if (m.wild && s.mode === ANIM.attack) {
      const { clip } = COURT[m.id].blow;
      rig.play(clip, (G.time - lag) % courtClip(m.id, clip).seconds, gdt, FADE, true);
    } else rig.play('Idle', G.time - lag + s.id * 1.7, gdt, 0.24, true);
  }
  private sound(m: Member, shown: Shown, x: number, z: number): void {
    const clip = m.move && courtSoundDue(m.id, m.clip, m.t < shown.heard ? 0 : shown.heard, m.t);
    shown.heard = m.move ? m.t : 0;
    if (clip) courtAt(x, z, clip);
    if (m.id === 'QE' && clip === 'ebb') speechAt(x, z, 'en-deepcourt-4', MIX.lord);
    if (m.id === 'QE' && clip === 'draw') speechAt(x, z, 'en:abyss-empress:order');
  }
  private missiles(lag: number): void {
    let k = 0;
    for (const c of TIDES.casts) {
      if ((c.kind !== 'spear' && c.kind !== 'pierce') || k >= SPEARS || (c.end >= 0 && c.t - c.end > 0.25)) continue;
      if (!this.shows(c)) continue;
      const spear = this.spears[k++];
      const stuck = c.end >= 0;
      const back = stuck ? 0 : lag;
      spear.visible = true;
      spear.position.set(c.x - c.vx * back, groundY(c.x, c.z) + c.y - c.vy * back, c.z - c.vz * back);
      spear.quaternion.setFromUnitVectors(UP, this.way.set(c.vx, c.vy, c.vz).normalize());
      spear.rotateY(c.t * (c.kind === 'pierce' ? 26 : 9));
    }
    for (; k < SPEARS; k++) this.spears[k].visible = false;
  }

  private leviathan(lag: number, gdt: number): void {
    const { whale, at } = this;
    if (!whale) return;
    const c = TIDES.casts.find(
      (q) => q.kind === 'depths' && !q.cut && q.t - LOCK > 0 && q.t - LOCK < WHALE.seconds && this.shows(q),
    );
    if (!c) {
      if (!this.posed) whale.root.visible = false;
      return;
    }
    this.swim(whale, c, c.t - LOCK - lag, at, gdt);
  }
  private swim(
    whale: TideRig,
    c: Cast,
    w: number,
    at: { along: number; up: number; pitch: number },
    gdt: number,
  ): void {
    whaleAt(w, at);
    const x = c.x + Math.sin(c.yaw) * at.along;
    const z = c.z + Math.cos(c.yaw) * at.along;
    whale.root.visible = true;
    whale.root.position.set(x, groundY(x, z) + at.up, z);
    whale.root.rotation.set(0, c.yaw - Math.PI / 2, at.pitch);
    whale.play('Hunt', w, gdt, 0.05);
    // under the ground it throws no shadow on it
    whale.shadowed(at.up > -3);
  }
  /** Shown by itself, swimming on the spot. */
  private posed = false;
  poseWhale(x: number, y: number, z: number, yaw: number, t: number, dt: number): void {
    this.posed = true;
    const { whale } = this;
    if (!whale) return;
    whale.root.visible = true;
    whale.root.position.set(x, y, z);
    whale.root.rotation.set(0, yaw - Math.PI / 2, 0);
    whale.play('Swim', t, dt, 0.2, true);
    whale.shadowed(true);
  }
  freeWhale(): void {
    this.posed = false;
    this.whale?.forget();
  }

  /** Weight: every blow that has just landed jolts the camera and holds the picture for an instant. */
  private feel(): void {
    let power = 0;
    for (const e of TIDES.splashes) {
      if (e.serial <= this.seen) continue;
      this.seen = e.serial;
      if (this.sees(e.x, e.z, 2)) power = Math.max(power, landed(e));
    }
    for (const c of TIDES.casts)
      if (c.kind === 'depths' && c.end < 0 && this.shows(c)) camShake(0.1 * Math.min(1, c.t / LOCK) ** 3);
    if (!power) return;
    camShake(Math.min(0.75, power));
    if (power > 0.15) hitstopTrigger(Math.min(0.075, power * 0.11));
  }
}
