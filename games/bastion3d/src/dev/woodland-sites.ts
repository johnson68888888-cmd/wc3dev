// What moves on the Thornwood's buildings, props and racked weapons, placed on their actual structure (points are in
// each model's own units, measured on the meshes): chimney smoke, steam off the resin still, night light in windows and
// doorways, resin and venom that seep, flies over the boar wallow, rot round the antler stone, glints on steel.
import * as T from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { GU } from '../render/uniforms.ts';
import type { Moment, Rgb } from '../thornwood/woodland-fx.ts';
import { groundY } from '../world/heights.ts';
import type { LabFx, Work } from './woodland-kit.ts';

type Point = readonly [number, number, number];
type Plan = {
  smoke?: Point;
  steam?: Point;
  windows?: readonly Point[];
  seep?: { from: Point; tint: Rgb; every: number };
  motes?: { at: Point; tint: Rgb; rise: number };
  rot?: Point;
  flies?: Point;
  glint?: readonly [Point, Point];
};
const WINDOW: Rgb = [1.4, 0.62, 0.2];
const RESIN: Rgb = [0.9, 0.42, 0.05];
const PLANS: Record<string, Plan> = {
  'resin-works': {
    smoke: [-0.22, 0.86, -0.155],
    steam: [0.11, 0.835, 0.261],
    windows: [
      [0.095, 0.463, -0.089],
      [-0.176, 0.157, -0.114],
    ],
  },
  'warden-lodge': {
    windows: [
      [0.029, 0.21, 0.426],
      [0.017, 0.217, -0.4],
      [0.039, 0.522, -0.386],
    ],
  },
  'forest-depot': {
    smoke: [-0.19, 0.625, -0.077],
    windows: [
      [0.23, 0.402, 0.062],
      [-0.373, 0.145, 0.323],
      [-0.151, 0.14, 0.439],
      [0.012, 0.526, 0.275],
      [-0.364, 0.151, -0.069],
      [0.031, 0.522, -0.091],
    ],
  },
  'resin-jar': { seep: { from: [0.241, 0.79, -0.134], tint: RESIN, every: 2.6 } },
  'antler-stone': { rot: [0, 0.05, 0], motes: { at: [-0.021, 0.86, 0.012], tint: [1.4, 0.12, 0.04], rise: 0.25 } },
  'spider-brood': { motes: { at: [-0.112, 0.403, -0.041], tint: [0.6, 0.12, 0.9], rise: 0.18 } },
  'boar-wallow': { flies: [-0.137, 0.3, -0.052] },
  'beetle-husk': { motes: { at: [0.019, 0.254, 0.061], tint: [0.45, 0.85, 0.1], rise: 0.2 } },
  'amber-staff': { motes: { at: [-0.023, 0.84, -0.22], tint: [1.6, 0.85, 0.22], rise: 0.12 } },
  'braced-pike': {
    glint: [
      [0, 0.84, 0],
      [0, 0.98, 0],
    ],
  },
};
const p = new T.Vector3();
const q = new T.Vector3();

export function sitePlan(key: string): boolean {
  return key in PLANS;
}

export class SiteWork implements Work {
  private readonly root: T.Object3D;
  private readonly plan: Plan;
  private readonly size: number;

  constructor(root: T.Object3D, key: string) {
    this.root = root;
    this.plan = PLANS[key];
    this.size = root.scale.x;
  }

  private at(point: Point, out: T.Vector3): T.Vector3 {
    return this.root.localToWorld(out.fromArray(point));
  }

  draw(fx: LabFx, m: Moment): void {
    const { plan } = this;
    if (plan.smoke) this.smoke(fx, m, this.at(plan.smoke, p), [0.2, 0.2, 0.21], 1);
    if (plan.steam) this.smoke(fx, m, this.at(plan.steam, p), [0.62, 0.6, 0.55], 0.45);
    for (const w of plan.windows ?? []) this.window(fx, m, this.at(w, p));
    if (plan.seep) this.seep(fx, m, plan.seep);
    if (plan.motes) this.motes(fx, m, plan.motes);
    if (plan.rot) this.rot(fx, m, this.at(plan.rot, p));
    if (plan.flies) this.flies(fx, m, this.at(plan.flies, p));
    if (plan.glint) this.glint(fx, m, plan.glint);
  }

  /** Smoke rolls out of the opening, leans with the wind and thins; `big` scales it. */
  private smoke(fx: LabFx, m: Moment, top: T.Vector3, tint: Rgb, big: number) {
    if (m.view > 120) return;
    for (let i = 0; i < 9; i++) {
      const u = (m.t * 0.16 + i / 9) % 1;
      const gust = Math.sin(m.t * 0.3 + i) * 0.4;
      q.set(top.x + u * (2.6 + gust) * big, top.y + u * 4.5 * big + 0.2, top.z + u * (0.8 + gust) * big);
      fx.vapour(q, (0.6 + 2.4 * u) * big, i + 17, u, tint);
    }
  }

  /** Lamplight behind a pane or a door gap: off by day, warm and a little unsteady at night. */
  private window(fx: LabFx, m: Moment, at: T.Vector3) {
    const night = GU.uNight.value;
    if (night < 0.05) return;
    const flicker = 0.85 + 0.15 * Math.sin(m.t * 7.3 + at.x) * Math.sin(m.t * 3.1 + at.z);
    fx.spark(at, 0.9 * this.size * 0.12, 0.18 * night * flicker, WINDOW);
    fx.spark(at, 0.25 * this.size * 0.12, 0.7 * night * flicker, WINDOW);
  }

  /** A slow bead runs from the lip down the side and gathers at the foot. */
  private seep(fx: LabFx, m: Moment, s: NonNullable<Plan['seep']>) {
    const u = (m.t / s.every) % 1;
    this.at(s.from, p);
    const floor = groundY(p.x, p.z) + 0.03;
    q.set(p.x, p.y + (floor - p.y) * u ** 1.6, p.z);
    fx.drop(q, 0.06 * (1 + u), 0, s.tint);
    q.y = floor;
    fx.drop(q, 0.16, 0.2, s.tint);
  }

  /** A few motes rise off the source and fade. */
  private motes(fx: LabFx, m: Moment, s: NonNullable<Plan['motes']>) {
    this.at(s.at, p);
    for (let i = 0; i < 5; i++) {
      const u = (m.t * 0.3 + i / 5 + dice(i, 3) * 0.1) % 1;
      const r = 0.06 * this.size * s.rise * 4;
      q.set(p.x + Math.sin(i * 2.4 + u * 3) * r, p.y + u * s.rise * this.size, p.z + Math.cos(i * 2.4 + u * 3) * r);
      fx.spark(q, 0.05, 1.3 * Math.sin(u * Math.PI), s.tint, 1.4);
    }
    fx.spark(p, 0.06 * this.size, 0.05 + 0.03 * Math.sin(m.t * 1.3), s.tint);
  }

  /** Rot pools round the base of the stag's shrine. */
  private rot(fx: LabFx, m: Moment, base: T.Vector3) {
    for (let i = 0; i < 4; i++) {
      const u = (m.t * 0.1 + i / 4) % 1;
      const a = i * 1.7 + u * 0.8;
      q.set(base.x + Math.cos(a) * 1.2, base.y + 0.3, base.z + Math.sin(a) * 1.2);
      fx.miasma(q, 1.6 + 1.2 * u, i + 5, u, 0.22);
    }
  }

  /** Flies wheel over the mud by day. */
  private flies(fx: LabFx, m: Moment, over: T.Vector3) {
    if (m.view > 25) return;
    for (let i = 0; i < 7; i++) {
      const a = m.t * (2.2 + dice(i, 1)) + i * 2.4;
      const r = 0.25 + 0.35 * dice(i, 2);
      q.set(
        over.x + Math.cos(a) * r,
        over.y + 0.2 * Math.sin(a * 1.7) + dice(i, 3) * 0.3,
        over.z + Math.sin(a * 1.3) * r,
      );
      fx.drop(q, 0.025, GU.uNight.value, [0.01, 0.01, 0.01]);
    }
  }

  /** Now and then a highlight runs up the blade. */
  private glint(fx: LabFx, m: Moment, [a, b]: readonly [Point, Point]) {
    const u = (m.t * 0.25) % 1;
    if (u > 0.2) return;
    this.at(a, p);
    this.at(b, q);
    p.lerp(q, u / 0.2);
    fx.spark(p, 0.05, 3 * Math.sin((u / 0.2) * Math.PI), [1.3, 1.3, 1.25]);
  }
}
