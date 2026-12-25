// The court on screen: a rigged body each with its weapon in hand, posed from the fight, with its power, shadow and
// life bar. While the master changes both her bodies stand in one place and a seam of light runs from one to the other.
import { lerp, lerpAngle } from '@wc3dev/core';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { FAR_BODY, swapBodies } from '../caldera/canyon-lod.ts';
import { beatOf, isLord, LORDS, type MageId, mageClip } from '../data/arcane.ts';
import { MOMENT } from '../data/arcane-lord.ts';
import SPOTS from '../data/arcane-spots.json' with { type: 'json' };
import { blobPush, hpPush } from '../fx/bars.ts';
import { mount, type Prop, Puppet, shade } from '../legion/puppet.ts';
import { CAM } from '../render/camera.ts';
import { vec4Dial } from '../sky/cosmos-ink.ts';
import { groundY } from '../world/heights.ts';
import { coat, type Seam } from './coat.ts';
import { arcaneModel } from './files.ts';
import type { Mage } from './mage.ts';
import { atEase, seamUp } from './mage-kit.ts';
import { REALM } from './realm.ts';
import { MAGES } from './roster.ts';
import { type Glow, shadowCoat } from './shadow-coat.ts';
import { easedTo } from './spells.ts';

const FADE: Record<string, number> = { Hurt: 0.05, Death: 0.1, Idle: 0.24, Walk: 0.18 };
const FAR = 62;
/** Second of a change at which she begins to turn round herself. */
const WHIRLS = 0.3;
/** One whole turn, from the old form's rise until the new one's power breaks out. */
function whirl(m: Mage, t: number): number {
  const rising = m.clip === 'Arise';
  const old = LORDS[m.turned - (rising ? 1 : 0)];
  const next = LORDS[m.turned + (rising ? 0 : 1)];
  if (!m.turning || !old || !next) return 0;
  const { seconds } = mageClip(old, 'Change');
  return (
    Math.PI * 2 * easedTo(t + (rising ? seconds : 0), WHIRLS, seconds + beatOf(next, 'Arise', next === 'S07' ? 1 : 0))
  );
}
const WARM: readonly MageId[] = ['E01S', 'U01'];
const spare = new T.Vector3();
/** Points of the skin by figure and set: the bone, and where it is on the figure at rest. */
const SKIN: Readonly<Record<string, Readonly<Record<string, readonly (string | number)[][]>>>> = SPOTS;

export class MageBody {
  readonly root: T.Object3D;
  readonly id: MageId;
  readonly ghost: boolean;
  readonly power = uniform(0.4);
  /** Of a shape of shadow: height of its feet, 0..1 of it there, 0..1 of its true colours, seconds. */
  readonly veil = vec4Dial();
  private readonly shadow: Glow | undefined;
  readonly seam: Seam = uniform(new T.Vector2());
  triangles = 0;
  walked = 0;
  /** The player sees where it stands. */
  shown = true;
  private readonly rig: Puppet;
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  private readonly gear = new Map<string, T.Object3D>();
  private readonly bones = new Map<string, T.Object3D>();
  /** Each set's points as their bones see them. */
  private readonly skin = new Map<string, { bone: T.Object3D; at: T.Vector3 }[]>();
  private clip = '';
  private fade = 1;

  constructor(id: MageId, ghost: boolean, shadow?: Glow) {
    this.shadow = shadow;
    this.id = id;
    this.ghost = ghost;
    const model = arcaneModel(id);
    this.rig = new Puppet(model);
    this.root = this.rig.root;
    this.dress(this.root);
    this.root.traverse((o) => {
      const { props = [] } = o.userData as { props?: Prop[] };
      for (const p of props) {
        const piece = arcaneModel(p.id).scene.clone();
        this.dress(piece);
        this.gear.set(p.id, mount(piece, this.bone(p.bone), p));
      }
    });
    shade(this.root, false);
    this.root.updateMatrixWorld(true);
    for (const [name, points] of Object.entries(SKIN[id] ?? {}))
      this.skin.set(
        name,
        points.map(([bone, x, y, z]) => {
          const own = this.bone(String(bone));
          return { bone: own, at: own.worldToLocal(new T.Vector3(+x, +y, +z)) };
        }),
      );
  }
  private dress(root: T.Object3D): void {
    const how = {
      warm: WARM.includes(this.id),
      ghost: this.ghost,
      seam: isLord(this.id) ? this.seam : undefined,
    };
    let mat: T.Material | undefined;
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.name === FAR_BODY) this.far.push(o);
      else if (o.layers.isEnabled(0)) {
        this.near.push(o);
        this.triangles += (o.geometry.index?.count ?? 0) / 3;
      }
      if (this.ghost) o.castShadow = false;
      if (!(o.material instanceof T.MeshStandardMaterial)) return;
      mat ??= this.shadow
        ? shadowCoat(o.material, this.power, this.veil, this.shadow)
        : coat(o.material, this.power, how);
      o.material = mat;
    });
  }
  bone(name: string): T.Object3D {
    let b = this.bones.get(name);
    b ??= this.root.getObjectByName(name);
    if (!b) throw Error(`${this.id} has no bone ${name}`);
    this.bones.set(name, b);
    return b;
  }
  /** Where a bone is in the world, `up` metres above it. */
  at(name: string, up = 0): [number, number, number] {
    const { x, y, z } = this.bone(name).getWorldPosition(spare);
    return [x, y + up, z];
  }
  /** Where the points of one set of its skin are in the world. */
  spots(name: string): [number, number, number][] {
    return (this.skin.get(name) ?? []).map(({ bone, at }) => {
      const { x, y, z } = spare.copy(at).applyMatrix4(bone.matrixWorld);
      return [x, y, z];
    });
  }
  /** World point `up` metres along the haft of the weapon it holds, and `out` metres the way it strikes. */
  haft(id: string, up: number, out = 0): [number, number, number] | undefined {
    const g = this.gear.get(id);
    if (!g) return;
    g.updateWorldMatrix(true, false);
    const { x, y, z } = g.localToWorld(spare.set(0, up, out));
    return [x, y, z];
  }
  play(clip: string, t: number, dt: number): void {
    if (clip !== this.clip) {
      this.fade = this.clip ? 0 : 1;
      this.clip = clip;
      this.rig.hold();
    }
    this.fade = Math.min(1, this.fade + dt / (FADE[clip] ?? 0.09));
    const { seconds } = mageClip(this.id, clip);
    const u = this.fade;
    const phase = atEase(clip) ? (t / seconds) % 1 : Math.min(0.9999, Math.max(0, t / seconds));
    this.rig.pose(clip, phase, u * u * (3 - 2 * u));
  }
  detail(away: boolean): void {
    swapBodies(this.near, this.far, away);
  }
}

/** How brightly its stones burn: they gather before a blow and are spent after it. */
function heat(m: Mage, t: number): number {
  if (m.down) return Math.max(0, 0.4 - t * 0.3);
  if (m.turning) return 1.6;
  const { hits } = mageClip(m.id, m.clip);
  if (!hits) return 0.45;
  const last = hits[hits.length - 1];
  const big = m.clip === 'Attack' ? 1 : 2.1;
  if (t < hits[0]) return 0.45 + big * (t / hits[0]) ** 2;
  return t < last ? 0.45 + big : 0.45 + big * Math.exp(-(t - last) * 3.5);
}
/** 0..1 of an image that is there: it comes and goes in a breath. */
export const ghostly = (m: Mage, now: number): number =>
  m.ghost ? Math.min(1, (now - m.ghost.from) / 0.35, (m.ghost.until - now) / 0.35) : 1;

/** She has stepped into her own shadow and is nowhere to be seen. */
export const unseen = (m: Mage, t: number): boolean => m.clip === 'Flash' && t >= MOMENT.gone && t < MOMENT.back;

export class Company {
  readonly group = new T.Group();
  readonly bodies = new Map<Mage, MageBody>();
  private readonly spare: MageBody[] = [];
  private readonly next = new Map<Mage, MageBody>();

  /** What of the field the player sees: the middle of something and its radius. */
  sees: (x: number, z: number, r: number) => boolean = () => true;

  prepare(ids: readonly MageId[], ghost = false): void {
    for (const id of ids) this.spare.push(this.make(id, ghost));
  }
  private make(id: MageId, ghost: boolean): MageBody {
    const b = new MageBody(id, ghost);
    this.group.add(b.root);
    return b;
  }
  private take(id: MageId, ghost: boolean): MageBody {
    const k = this.spare.findIndex((s) => s.id === id && s.ghost === ghost);
    const b = k >= 0 ? this.spare.splice(k, 1)[0] : this.make(id, ghost);
    b.walked = 0;
    b.seam.value.set(0, 0);
    return b;
  }
  private bodyOf(m: Mage): MageBody {
    let b = this.bodies.get(m);
    if (b?.id === m.id) return b;
    if (b) this.spare.push(b);
    b = this.next.get(m);
    this.next.delete(m);
    if (b?.id !== m.id) b = this.take(m.id, !!m.ghost);
    this.bodies.set(m, b);
    return b;
  }
  triangles(): number {
    let n = 0;
    for (const m of MAGES) n += this.bodyOf(m).triangles;
    return n;
  }
  frame(dt: number, a: number, lag: number): void {
    for (const [m, b] of this.bodies) {
      if (MAGES.includes(m)) continue;
      this.bodies.delete(m);
      this.spare.push(b);
    }
    for (const [m, b] of this.next) {
      if (MAGES.includes(m) && m.clip === 'Change') continue;
      this.next.delete(m);
      this.spare.push(b);
    }
    for (const b of this.spare) b.root.visible = false;
    for (const m of MAGES) this.show(m, this.bodyOf(m), dt, a, lag);
  }
  /** Both in one place: the seam climbs from the feet, the new one whole below it, the old one above. */
  private change(m: Mage, b: MageBody, t: number, y: number, dt: number): void {
    const left = m.clip === 'Change' ? mageClip(m.id, 'Change').seconds - t : 9;
    const up = seamUp(left, m.kin.tall);
    if (up === undefined) {
      b.seam.value.set(0, 0);
      return;
    }
    const to = LORDS[m.turned + 1];
    if (!to) return;
    const line = y + up;
    b.seam.value.set(line, 1);
    let n = this.next.get(m);
    if (!n) {
      n = this.take(to, false);
      this.next.set(m, n);
    }
    n.root.visible = true;
    n.root.position.copy(b.root.position);
    n.root.rotation.copy(b.root.rotation);
    n.seam.value.set(line, -1);
    n.play('Arise', 0, dt);
    n.power.value = 2;
    n.detail(false);
  }
  private show(m: Mage, b: MageBody, dt: number, a: number, lag: number): void {
    const [x, z] = [lerp(m.px, m.x, a), lerp(m.pz, m.z, a)];
    const y = groundY(x, z);
    const { root } = b;
    b.shown = this.sees(x, z, m.kin.tall + 4);
    if (!b.shown) {
      root.visible = false;
      return;
    }
    const moved = Math.hypot(x - root.position.x, z - root.position.z);
    if (root.visible && m.clip === 'Walk' && moved < 3) b.walked += moved;
    const t = Math.max(0, m.t - lag);
    const sink = m.down ? Math.max(0, t - mageClip(m.id, 'Death').seconds - 1.2) * 0.9 : 0;
    root.visible = !unseen(m, t);
    root.position.set(x, y - sink, z);
    root.rotation.y = lerpAngle(m.pyaw, m.yaw, a) - Math.PI / 2 + whirl(m, t);
    root.scale.setScalar(Math.max(0.02, ghostly(m, REALM.time - lag)));
    const { stride = 1, seconds } = mageClip(m.id, 'Walk');
    if (m.clip === 'Walk') b.play('Walk', (b.walked / stride) * seconds, dt);
    else b.play(m.clip, m.clip === 'Idle' ? REALM.time - lag + m.who * 1.7 : t, dt);
    b.power.value += (heat(m, t) - b.power.value) * Math.min(1, dt * 14);
    b.detail(CAM.dist > FAR && !m.turning);
    this.change(m, b, t, y, dt);
    root.updateMatrixWorld(true);
    if (m.down || !root.visible) return;
    const { body, tall } = m.kin;
    blobPush(x, y, z, body * 1.15);
    if (!m.ghost) hpPush(x, y + tall + 0.45, z, 0.7 + body, Math.max(0, m.hp / m.whole));
  }
}
