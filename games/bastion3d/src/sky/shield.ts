// The dome of the shield tower: a skin of hexagons that bends what lies behind it, rings where it is struck, and goes
// to pieces from the last blow outward when it can bear no more.
import { snoise, sstep } from '@wc3dev/render';
import {
  cameraPosition,
  cameraViewMatrix,
  Discard,
  Fn,
  float,
  fract,
  mix,
  normalWorld,
  positionLocal,
  positionWorld,
  screenUV,
  smoothstep,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
  viewportSharedTexture,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { DOME } from '../data/sky-war.ts';
import { HUMAN } from '../sim/faction.ts';
import { foesNear, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { note, WAR } from './war.ts';

const DENTS = 10;

/** x: distance to the edge of the hexagon holding `p` (0 at the edge), yz: that hexagon's middle. */
function hexagon(p: T.Node<'vec2'>): T.Node<'vec3'> {
  const s = vec2(1, 1.7320508);
  const a = fract(p.div(s)).sub(0.5).mul(s);
  const b = fract(p.div(s).add(0.5)).sub(0.5).mul(s);
  const near = a.dot(a).lessThan(b.dot(b)).select(a, b).toVar();
  const q = near.abs();
  const edge = float(0.5).sub(q.x.max(q.dot(vec2(0.5, 0.8660254))));
  return vec3(edge, p.sub(near));
}
export class Dome {
  readonly mesh: T.Mesh;
  /** Its middle on the ground. */
  readonly at = new T.Vector3();
  /** Where each blow fell (unit) and its age in seconds. */
  private readonly dents = Array.from({ length: DENTS }, () => new T.Vector4(0, 1, 0, 9));
  /** x: 0..1 closed from the top down, y: 0..1 gone to pieces, z: seconds, w: strength left. */
  private readonly life = uniform(new T.Vector4(0, 0, 0, 1));
  private next = 0;
  private strength: number = DOME.bears;
  /** Seconds since it broke, -1: whole. */
  private broken = -1;
  private rose = 0;

  constructor() {
    this.mesh = new T.Mesh(new T.SphereGeometry(1, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), this.skin());
    this.mesh.scale.setScalar(DOME.r);
    this.mesh.renderOrder = 8;
    this.mesh.frustumCulled = false;
  }
  get up(): boolean {
    return this.broken < 0 && this.rose > 0.9;
  }
  reset(x: number, z: number): void {
    this.at.set(x, groundY(x, z), z);
    this.mesh.position.copy(this.at);
    this.strength = DOME.bears;
    this.broken = -1;
    this.rose = 0;
    for (const d of this.dents) d.w = 9;
  }
  /** A blow at world (x, y, z). */
  strike(x: number, y: number, z: number, weight = 1): void {
    const { at } = this;
    const d = this.dents[this.next++ % DENTS];
    d.set(x - at.x, Math.max(0.05, y - at.y), z - at.z, 0);
    const l = Math.hypot(d.x, d.y, d.z);
    d.set(d.x / l, d.y / l, d.z / l, 0);
    this.strength -= weight;
    if (this.strength > 0) return;
    this.broken = 0;
    note('burst', at.x + d.x * DOME.r, at.y + d.y * DOME.r, at.z + d.z * DOME.r, 0, DOME.r, [at.x, at.y, at.z]);
  }
  /** Runs `dt` seconds with `power` 0..1.9 from the tower. */
  step(dt: number, power: number): void {
    for (const d of this.dents) d.w += dt;
    if (this.broken >= 0) {
      this.broken += dt;
      if (this.broken > DOME.down && power > 0.4) {
        this.broken = -1;
        this.rose = 0;
        this.strength = DOME.bears * Math.max(1, power);
      }
    } else {
      const want = power > 0.3 ? 1 : 0;
      this.rose += Math.sign(want - this.rose) * Math.min(Math.abs(want - this.rose), dt / DOME.close);
    }
    if (this.up) this.hold();
    this.life.value.set(
      this.rose,
      this.broken < 0 ? 0 : Math.min(1, this.broken / 0.7),
      WAR.time,
      this.strength / DOME.bears,
    );
  }
  /** Shows a shield of the match as the simulation has it: how far it is up, the share it can still bear and the
   *  seconds since it broke (-1: whole). Its dents are the war's notes. */
  mirror(x: number, z: number, rose: number, share: number, broken: number): void {
    const { at } = this;
    at.set(x, groundY(x, z), z);
    this.mesh.position.copy(at);
    for (const d of this.dents) d.w = 9;
    let k = 0;
    for (let i = WAR.notes.length - 1; i >= 0 && k < DENTS; i--) {
      const n = WAR.notes[i];
      if (n.kind !== 'dent' || n.path[0] !== x || n.path[2] !== z) continue;
      const [dx, dy, dz] = [n.x - x, Math.max(0.6, n.y - at.y) * 4, n.z - z];
      const l = Math.hypot(dx, dy, dz) || 1;
      this.dents[k++].set(dx / l, dy / l, dz / l, WAR.time - n.at);
    }
    this.life.value.set(rose, Math.max(0, Math.min(1, broken / 0.7)), WAR.time, share);
    this.mesh.visible = rose > 0.01 || (broken >= 0 && broken < 0.7);
  }
  /** Nobody of the horde walks in: they are set back at the skin, and it rings under their blows. */
  private hold(): void {
    const { at } = this;
    for (const q of foesNear(HUMAN, at.x, at.z, DOME.r + 0.2)) {
      const [dx, dz] = [q.x - at.x, q.z - at.z];
      const d = Math.hypot(dx, dz);
      if (!this.up || d > DOME.r + 0.2 || d < 1) continue;
      shove(q.key, dx / d, dz / d, 1.6);
      this.strike(q.x, at.y + 1, q.z, 0.12);
    }
  }
  show(): void {
    this.mesh.visible = this.rose > 0.01 && this.broken < 0.7;
  }
  private skin(): T.MeshBasicNodeMaterial {
    const { life } = this;
    const list = uniformArray<'vec4'>(this.dents, 'vec4');
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
    m.forceSinglePass = true;
    m.colorNode = Fn(() => {
      const n = positionLocal.normalize();
      // seen from below its foot, a map that keeps every hexagon's shape
      const cell = hexagon(n.xz.div(n.y.add(1)).mul(9.5)).toVar();
      const pick = snoise(vec3(cell.yz.mul(3.7), 1))
        .mul(0.5)
        .add(0.5);
      Discard(n.y.oneMinus().add(pick.mul(0.1)).greaterThan(life.x.mul(1.15)));
      const ring = float(0).toVar();
      const push = float(0).toVar();
      const last = float(9).toVar();
      for (let k = 0; k < DENTS; k++) {
        const d = list.element(k);
        const far = n.dot(d.xyz).clamp(-1, 1).acos().mul(DOME.r);
        const fade = d.w.mul(-3.2).exp();
        const wave = sstep(0.75, 0, far.sub(d.w.mul(8.5)).abs()).mul(fade);
        ring.addAssign(wave.add(sstep(1.9, 0.1, far).mul(d.w.mul(-6).exp()).mul(1.6)));
        push.addAssign(wave.mul(far.sub(d.w.mul(8.5)).mul(5).sin()));
        last.assign(d.w.lessThan(0.75).select(last.min(far), last));
      }
      // whole hexagons leave, those nearest the blow first
      Discard(life.y.greaterThan(0).and(life.y.mul(1.7).sub(last.div(DOME.r).mul(0.5)).greaterThan(pick)));
      const view = cameraPosition.sub(positionWorld).normalize();
      const rim = normalWorld.dot(view).abs().oneMinus();
      const seam = sstep(0.055, 0.012, cell.x);
      const weak = life.w.oneMinus().clamp(0, 1);
      const beat = snoise(vec3(cell.yz.mul(0.5), life.z.mul(0.7)))
        .mul(0.5)
        .add(0.5);
      const bevel = sstep(0.16, 0.02, cell.x);
      const bend = cameraViewMatrix
        .mul(vec4(normalWorld, 0))
        .xy.mul(rim.mul(0.016).add(bevel.mul(0.007)).add(push.mul(0.024)));
      const behind = viewportSharedTexture(screenUV.add(bend)).rgb;
      const cool = mix(vec3(0.1, 0.42, 1.25), vec3(1.4, 0.36, 0.1), weak.mul(weak));
      const lit = seam
        .mul(rim.mul(0.55).add(0.1).add(beat.mul(0.1)))
        .add(rim.pow(3).mul(0.5))
        .add(ring.mul(seam.mul(1.3).add(bevel.mul(0.5)).add(0.22)))
        .add(sstep(0.1, 0, n.y).mul(0.55))
        .add(smoothstep(0, 0.3, life.y).mul(0.5));
      return vec4(behind.mul(rim.mul(-0.14).add(1)).add(cool.mul(lit)), 1);
    })() as T.Node<'vec4'>;
    return m;
  }
}
