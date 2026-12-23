// The forge's machines on screen: a rigged body each, posed from its fighter, with its glow, shadow and life bar.
import { lerp, lerpAngle } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { isForm, SWAP } from '../data/sky-boss.ts';
import { STATURE, UNIT, type UnitId, unitClip } from '../data/sky-units.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { Puppet, shade } from '../legion/puppet.ts';
import { CAM } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Fighter } from './fighter.ts';
import { skyModel } from './files.ts';
import { glowUniform, lit, seamUniform } from './machine.ts';
import { FIGHTERS } from './roster.ts';
import type { Sees } from './sight.ts';
import { isStill } from './striker.ts';
import { WAR } from './war.ts';

/** Seconds a clip takes to come out of the one before. */
const FADE: Record<string, number> = { Hurt: 0.05, Death: 0.1, Idle: 0.22, Walk: 0.18, Sleep: 0.7 };
const FAR = 62;
/** Whose stones burn in a light of their own. */
const LIGHT: Partial<Record<UnitId, readonly [number, number, number]>> = {
  U06: [1.5, 0.95, 0.25],
  U07: [1.7, 0.5, 0.08],
  U08: [0.95, 0.2, 1.7],
};

export class Body {
  readonly root: T.Object3D;
  readonly id: UnitId;
  readonly triangles: number;
  readonly glow = glowUniform();
  readonly seam = seamUniform();
  /** Metres walked. */
  walked = 0;
  private readonly rig: Puppet;
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  private clip = '';
  private fade = 1;

  constructor(id: UnitId) {
    this.id = id;
    this.rig = new Puppet(skyModel(id));
    this.root = this.rig.root;
    this.root.rotation.order = 'YZX';
    this.root.scale.setScalar(STATURE[id] ?? 1);
    shade(this.root, false);
    let count = 0;
    let mat: T.Material | undefined;
    this.root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.name === FAR_BODY) this.far.push(o);
      else if (o.layers.isEnabled(0)) {
        this.near.push(o);
        count += (o.geometry.index?.count ?? 0) / 3;
      }
      if (!(o.material instanceof T.MeshStandardMaterial)) return;
      mat ??= lit(o.material, this.glow, isForm(id) ? this.seam : undefined, LIGHT[id]);
      o.material = mat;
    });
    this.triangles = count;
  }
  bone(name: string): T.Object3D {
    const b = this.root.getObjectByName(name);
    if (!b) throw Error(`${this.id} has no bone ${name}`);
    return b;
  }
  /** Shows second `t` of `clip`. */
  play(clip: string, t: number, dt: number): void {
    if (clip !== this.clip) {
      this.fade = this.clip ? 0 : 1;
      this.clip = clip;
      this.rig.hold();
    }
    this.fade = Math.min(1, this.fade + dt / (FADE[clip] ?? 0.09));
    const { seconds } = unitClip(this.id, clip);
    const u = this.fade;
    const phase = isStill(clip) ? (t / seconds) % 1 : Math.min(0.9999, Math.max(0, t / seconds));
    this.rig.pose(clip, phase, u * u * (3 - 2 * u));
  }
  detail(far: boolean): void {
    for (const m of this.near) m.visible = !far;
    for (const m of this.far) m.visible = far;
  }
}

/** How brightly a machine burns: it gathers light before a blow and is spent after it. */
function heat(f: Fighter, t: number): number {
  if (f.down) return Math.max(0, 0.8 - t * 0.7) * (Math.sin(t * 47) > -0.3 ? 1 : 0.2);
  if (f.clip === 'Sleep') return 0.12;
  const { hits } = unitClip(f.id, f.clip);
  if (!hits) return 1;
  const last = hits[hits.length - 1];
  const big = f.clip.startsWith('Attack') || f.clip === 'Shot' ? 1.6 : 3.4;
  if (t < hits[0]) return 1 + big * (t / hits[0]) ** 2;
  return t < last ? 1 + big : 1 + big * Math.exp(-(t - last) * 4) - 0.5 * Math.min(1, (t - last) * 2);
}

export class Crew {
  readonly group = new T.Group();
  readonly bodies = new Map<Fighter, Body>();
  private readonly spare: Body[] = [];
  /** The second body of somebody who is changing. */
  private readonly next = new Map<Fighter, Body>();

  /** Bodies made ahead, for the shaders and the first picture. */
  prepare(ids: readonly UnitId[]): void {
    for (const id of ids) this.spare.push(this.make(id));
  }
  private make(id: UnitId): Body {
    const b = new Body(id);
    this.group.add(b.root);
    return b;
  }
  private bodyOf(f: Fighter): Body {
    let b = this.bodies.get(f);
    if (b?.id === f.id) return b;
    if (b) this.spare.push(b);
    b = this.next.get(f);
    this.next.delete(f);
    if (b?.id !== f.id) b = this.take(f.id);
    this.bodies.set(f, b);
    return b;
  }
  private take(id: UnitId): Body {
    const k = this.spare.findIndex((s) => s.id === id);
    const b = k >= 0 ? this.spare.splice(k, 1)[0] : this.make(id);
    b.walked = 0;
    b.seam.value.set(0, 0);
    return b;
  }
  triangles(): number {
    let n = 0;
    for (const f of FIGHTERS) n += this.bodyOf(f).triangles;
    return n;
  }
  frame(dt: number, a: number, lag: number, sees: Sees): void {
    for (const [f, b] of this.bodies) {
      if (FIGHTERS.includes(f)) continue;
      this.bodies.delete(f);
      this.spare.push(b);
    }
    for (const [f, b] of this.next) {
      if (FIGHTERS.includes(f) && f.clip === 'Ascend') continue;
      this.next.delete(f);
      this.spare.push(b);
    }
    for (const b of this.spare) b.root.visible = false;
    for (const f of FIGHTERS)
      if (sees(f.x, f.z, 12)) this.show(f, this.bodyOf(f), dt, a, lag);
      else this.hide(f);
  }
  private hide(f: Fighter): void {
    for (const b of [this.bodies.get(f), this.next.get(f)]) if (b) b.root.visible = false;
  }
  /** Both bodies in one shell: a seam of light climbs it, the old one ends there and the new one begins. */
  private change(f: Fighter, b: Body, t: number, y: number, dt: number): void {
    const on = f.clip === 'Ascend' && t > SWAP;
    if (!on) {
      b.seam.value.set(0, 0);
      return;
    }
    const line = y + 1.1 + (12.3 * (t - SWAP)) / 0.68;
    b.seam.value.set(line, 1);
    let n = this.next.get(f);
    if (!n) {
      n = this.take('J3');
      this.next.set(f, n);
    }
    n.root.visible = true;
    n.root.position.copy(b.root.position);
    n.root.rotation.copy(b.root.rotation);
    n.seam.value.set(line, -1);
    n.play('Born', t - SWAP, dt);
    n.glow.value = 4;
    n.detail(false);
  }
  private show(f: Fighter, b: Body, dt: number, a: number, lag: number): void {
    const [x, z] = [lerp(f.px, f.x, a), lerp(f.pz, f.z, a)];
    const y = groundY(x, z) + f.rise;
    const { root } = b;
    const moved = Math.hypot(x - root.position.x, z - root.position.z);
    if (root.visible && f.clip === 'Walk' && moved < 3) b.walked += moved;
    const t = Math.max(0, f.t - lag);
    const sink = f.down ? Math.max(0, t - unitClip(f.id, 'Death').seconds - 2.6) * 1.2 : 0;
    root.visible = true;
    root.position.set(x, y - sink, z);
    root.rotation.y = lerpAngle(f.pyaw, f.yaw, a) - Math.PI / 2;
    const { stride = 1, seconds } = unitClip(f.id, 'Walk');
    if (f.clip === 'Walk') b.play('Walk', (b.walked / stride) * seconds, dt);
    else b.play(f.clip, f.clip === 'Idle' ? WAR.time - lag + f.home.x : t, dt);
    b.glow.value += (heat(f, t) - b.glow.value) * Math.min(1, dt * 14);
    b.detail(CAM.dist > FAR);
    this.change(f, b, t, y, dt);
    if (f.down) return;
    const { body, hp, high } = UNIT[f.id];
    blobPush(x, y, z, body * 1.2);
    hpPush(x, y + high * 1.9 + 0.7, z, 1 + body, Math.max(0, f.hp / hp));
  }
}
