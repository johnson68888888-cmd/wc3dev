// The star seal. In the ground it is a carving: grooves with walls, a floor deep down and the light that stands in
// them, cut stroke by stroke. In the air behind her it is drawn in the same strokes.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  Fn,
  float,
  length,
  min,
  mix,
  positionWorld,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { groundSheet } from '../../fx/ground-sheet.ts';
import { heaven, vec4Dial } from '../../sky/cosmos-ink.ts';
import { glowing } from '../inks.ts';
import { Lot } from './lot.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
const VIOLET = vec3(0.62, 0.32, 1.9);
/** 1 where `d` is less than `edge`, blurred by `soft`. */
const within = (d: F, edge: F, soft: number): F => smoothstep(edge.sub(soft), edge.add(soft), d).oneMinus();
const POINTS = 7;
const tip = (k: number): [number, number] => {
  const turn = (k * 3 * Math.PI * 2) / POINTS;
  return [Math.sin(turn) * 0.8, Math.cos(turn) * 0.8];
};
/** Distance from `p` (its radius is 1) to the nearest stroke of the star drawn so far, `done` 0..1. */
function strokes(p: V2, done: F): F {
  let d: F = float(9);
  for (let k = 0; k < POINTS; k++) {
    const [a, b] = [tip(k), tip(k + 1)];
    const reach = done
      .mul(POINTS + 1.5)
      .sub(k)
      .clamp(0, 1);
    const line = vec2(b[0] - a[0], b[1] - a[1]);
    const q = p.sub(vec2(...a));
    const u = q.dot(line).div(line.dot(line)).clamp(0, 1).min(reach);
    d = min(d, length(q.sub(line.mul(u))).add(reach.lessThan(0.001).select(float(9), float(0))));
  }
  const r = length(p);
  const turn = p.x
    .atan(p.y)
    .div(Math.PI * 2)
    .add(0.5);
  for (const [at, from, way] of [
    [0.97, 0.05, 1],
    [0.84, 0.25, -1],
    [0.31, 0.45, 1],
  ] as const) {
    const open = way > 0 ? turn : turn.oneMinus();
    const gap = open.lessThan(done.sub(from).div(0.5)).select(float(0), float(9));
    d = min(d, r.sub(at).abs().add(gap));
  }
  // short marks between the two rings
  const tooth = turn
    .mul(28)
    .fract()
    .sub(0.5)
    .abs()
    .div(28)
    .mul(Math.PI * 2)
    .mul(r);
  const between = r.sub(0.905).abs().sub(0.04).max(0);
  return min(
    d,
    tooth
      .add(between)
      .add(0.006)
      .add(done.lessThan(0.8).select(float(9), float(0))),
  );
}
export class Carving {
  readonly mesh: T.Mesh;
  /**
   * x, z, radius, the way it is turned; and x how much is cut, y light, z radius of the hole in it, w how much left.
   */
  private readonly at = vec4Dial();
  private readonly life = vec4Dial();
  private readonly time = uniform(0);
  private readonly corner = uniform(new T.Vector2());
  private asked = false;

  constructor() {
    this.mesh = groundSheet(14, this.corner, (p) => this.ink(p));
  }
  /** World point `w` as the star sees it: its middle at 0, its rim at 1. */
  private local(w: V2): V2 {
    const { at } = this;
    const [s, c] = [at.w.sin(), at.w.cos()];
    const q = w.sub(at.xy);
    return vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c))).div(at.z);
  }
  private ink(xz: V2): T.Node<'vec4'> {
    return Fn(() => {
      const eye = positionWorld.sub(cameraPosition).toVar();
      const slant = eye.xz.div(eye.y.abs().max(0.2)).toVar();
      const chip = snoise(vec3(xz.mul(3.1), 1))
        .mul(0.012)
        .add(snoise(vec3(xz.mul(9), 4)).mul(0.005))
        .toVar();
      const groove = this.groove(xz, slant, chip).toVar();
      const { inside, hole } = this.pit(xz, slant, chip);
      return mix(groove, vec4(inside, 0.98), hole);
    })() as T.Node<'vec4'>;
  }
  /** The strokes with their walls and the light on their floor. */
  private groove(xz: V2, slant: V2, chip: F): T.Node<'vec4'> {
    const { life, time } = this;
    const half = float(0.036).mul(life.w);
    const p = this.local(xz).toVar();
    const top = strokes(p, life.x).add(chip).toVar();
    const deep = strokes(this.local(xz.add(slant.mul(0.34))), life.x)
      .add(chip)
      .toVar();
    const cut = within(top, half, 0.004);
    const floor = within(deep, half, 0.006);
    const lip = within(top, half.add(0.018), 0.016).mul(cut.oneMinus());
    const run = snoise(vec3(p.mul(4), time.mul(1.6)))
      .mul(0.3)
      .add(0.8);
    const hot = mix(VIOLET, vec3(1.7, 1.45, 2.2), sstep(0.014, 0, deep))
      .mul(run)
      .mul(life.y)
      .mul(1.3);
    const halo = top.sub(half).max(0).mul(-30).exp().mul(cut.oneMinus()).mul(0.16);
    // its walls are earth, lit from below by what stands on the floor
    const stone = snoise(vec3(xz.mul(7), 6))
      .mul(0.03)
      .add(0.075);
    const wall = vec3(stone, stone.mul(0.78), stone.mul(0.72)).add(VIOLET.mul(0.05));
    const light = mix(wall, hot, floor.mul(within(deep, half.mul(0.55), 0.012).mul(0.75).add(0.25)))
      .mul(cut)
      .add(VIOLET.mul(halo).mul(life.y));
    const alpha = cut
      .mul(0.96)
      .max(lip.mul(0.42))
      .mul(sstep(0, 0.06, life.w));
    return vec4(light, alpha);
  }
  /** The hole it breaks open to: a torn rim, walls of earth, the night far below. */
  private pit(xz: V2, slant: V2, chip: F): { inside: T.Node<'vec3'>; hole: F } {
    const { life, time } = this;
    const p = this.local(xz);
    const hole = within(length(p).add(chip.mul(5)), life.z, 0.006).mul(sstep(0, 0.02, life.z));
    const under = length(this.local(xz.add(slant.mul(1.1)))).add(chip.mul(4));
    const abyss = within(under, life.z, 0.015);
    const earth = fbm(vec3(xz.mul(3), 2))
      .mul(0.5)
      .add(0.5);
    const wall = mix(vec3(0.045, 0.032, 0.05), vec3(0.14, 0.1, 0.13), earth).mul(VIOLET.mul(0.5).add(0.7));
    const night = heaven(p.mul(3), slant.mul(0.2), time).mul(0.9).add(VIOLET.mul(0.1));
    return { inside: mix(wall, night, abyss), hole };
  }
  /** `cut` 0..1 of it carved, `open` metres of ground gone from its middle, `left` 1..0 as it closes again. */
  show(
    s: { x: number; z: number; yaw: number },
    r: number,
    cut: number,
    light: number,
    open: number,
    left: number,
    t: number,
  ): void {
    if (left <= 0) return;
    this.asked = true;
    this.at.value.set(s.x, s.z, r, s.yaw);
    this.life.value.set(cut, light, (open / r) * Math.min(1, left), left);
    this.time.value = t;
    this.corner.value.set(Math.round(s.x), Math.round(s.z));
  }
  end(): void {
    this.mesh.visible = this.asked;
    this.asked = false;
  }
}
/** The same star drawn in the air on a card two across. `aLot`: how much is drawn, light, seconds, seed. */
export function sigils(max: number): Lot {
  const lot = attribute<'vec4'>('aLot', 'vec4');
  const ink = glowing(
    Fn(() => {
      const p = uv().mul(2).sub(1).mul(1.08).toVar();
      const d = strokes(p, lot.x).toVar();
      const pulse = snoise(vec3(p.mul(3), lot.z))
        .mul(0.35)
        .add(0.8);
      const line = sstep(0.011, 0.003, d);
      const halo = d.mul(-46).exp().mul(0.3);
      const dust = smoothstep(0.55, 0.9, snoise(vec3(p.mul(24), 3)))
        .mul(sstep(1, 0.6, length(p)))
        .mul(0.4);
      return vec4(
        vec3(0.72, 0.42, 2)
          .mul(halo.add(dust))
          .add(vec3(1.7, 1.4, 2.1).mul(line))
          .mul(pulse)
          .mul(lot.y),
        0,
      );
    })(),
  );
  return new Lot(new T.PlaneGeometry(2.16, 2.16), ink, max, 7);
}
/**
 * A band of the heavens, one metre in radius, marked in hours. `aLot`: light, how much of it is closed, seed, 1 for a
 * ripple of air.
 */
export function hoops(max: number): Lot {
  const lot = attribute<'vec4'>('aLot', 'vec4');
  const ink = glowing(
    Fn(() => {
      const [u, v] = [uv().x, uv().y];
      const shown = within(u, lot.y, 0.01);
      const rail = sstep(0.09, 0.03, min(v, v.oneMinus()));
      const mark = sstep(0.16, 0.08, u.mul(72).fract().sub(0.5).abs()).mul(sstep(0.28, 0.24, v.sub(0.5).abs()));
      const sign = sstep(0.1, 0.3, snoise(vec3(u.mul(110), v.mul(5), lot.z)))
        .mul(sstep(0.3, 0.2, v.sub(0.5).abs()))
        .mul(0.4);
      // a ripple of torn air has neither rails nor marks
      const ripple = sstep(0, 0.5, v)
        .mul(sstep(1, 0.5, v))
        .mul(0.22);
      const drawn = vec3(1.5, 1.25, 2.2)
        .mul(rail.add(mark))
        .add(vec3(0.8, 0.45, 2).mul(sign.add(0.08)));
      const light = mix(drawn, vec3(1, 1, 1.25).mul(ripple), lot.w);
      return vec4(light.mul(lot.x), lot.x.min(1).mul(lot.w.oneMinus()).mul(0.4)).mul(shown);
    })(),
  );
  const geo = new T.CylinderGeometry(1, 1, 0.13, 96, 1, true);
  return new Lot(geo, ink, max, 7);
}
