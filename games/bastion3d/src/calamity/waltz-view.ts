// The waltz on her body: the sword that sets over her open palm and is taken by the hilt, the ribbon behind it, the
// place without colour, and a white line on everyone the ribbon has touched.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { CUTS, danceAt, sliceAt, WALTZ } from '../data/calamity-waltz.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { hushField, hushLip } from '../render/hush-grade.ts';
import { camera } from '../render/render.ts';
import type { BloodDial } from './blood-ink.ts';
import type { Brood } from './brood.ts';
import type { CalamityBody } from './calamity-body.ts';
import { unit } from './crags.ts';
import { calamityModel } from './files.ts';
import { floorY, LENS, worldX, worldZ } from './lens.ts';
import { alivePrey, type Prey, whereIs } from './prey.ts';
import { spent, TAU } from './show-kit.ts';
import { SilkRibbon } from './silk-ribbon.ts';
import { floorOf, waltzing } from './waltz-acts.ts';
import { bloodSword } from './waltz-ink.ts';
import type { PaleWidow } from './widow.ts';

/** Seconds of the clip: the sword sets, her right hand has it, and it falls to petals again. */
const SETS = [0.22, 0.51] as const;
const TAKEN = [0.47, 0.57] as const;
const SHEDS = [1.54, 1.72] as const;
/** The clock of what hangs in stopped time: it all but stands. */
export function hushed(t: number): number {
  const { stops, runs } = WALTZ;
  const still = Math.min(Math.max(0, t - stops), runs - stops);
  return Math.min(t, stops) + still * 0.06 + Math.max(0, t - runs);
}
const soft = (u: number): number => unit(u) ** 2 * (3 - 2 * unit(u));

export class WaltzView {
  readonly group = new T.Group();
  private readonly made: BloodDial = uniform(0);
  private readonly heat: BloodDial = uniform(0);
  private readonly sword = calamityModel('W15').scene;
  private readonly ribbon = new SilkRibbon();
  private readonly palm = new T.Matrix4();
  private readonly size = new T.Vector3();
  private readonly spare = [0, 1].map(() => ({ p: new T.Vector3(), q: new T.Quaternion(), s: new T.Vector3() }));
  /** When the line comes upon each of them. */
  private readonly lines = new Map<Prey, number>();

  constructor() {
    this.sword.matrixAutoUpdate = false;
    this.sword.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.computeBoundingBox();
      const { min, max } = o.geometry.boundingBox as T.Box3;
      if (o.material instanceof T.MeshStandardMaterial)
        o.material = bloodSword(o.material, { made: this.made, heat: this.heat }, [min.y, max.y]);
    });
    this.group.add(this.sword, this.ribbon.mesh);
    this.hide();
  }
  hide(): void {
    this.sword.visible = this.ribbon.mesh.visible = false;
    hushField.value.w = 0;
  }
  /** Where she is to be drawn: the dance is smoother than the steps of the fight. */
  placed(m: PaleWidow, t: number): PaleWidow {
    if (!waltzing(m) || t < WALTZ.dances || t > WALTZ.ends) return m;
    const { x, z, yaw } = danceAt(floorOf(m), t);
    return Object.create(m, {
      x: { value: x },
      px: { value: x },
      z: { value: z },
      pz: { value: z },
      yaw: { value: yaw },
      pyaw: { value: yaw },
    });
  }
  /** After her body has been posed. */
  show(m: PaleWidow, body: CalamityBody, t: number): void {
    if (!waltzing(m)) return;
    const { x, z } = m.aim;
    const rings = spent(unit((t - WALTZ.stops) / 0.2) * 4) / spent(4);
    const felt = unit((t - WALTZ.stops) / 0.06) * (1 - unit((t - WALTZ.runs) / 0.1));
    hushField.value.set(worldX(x), worldZ(z), Math.max(0.01, WALTZ.r * LENS.k * rings), felt);
    hushLip.value = felt * (1 - unit((t - WALTZ.stops - 0.14) / 0.14));
    this.ribbon.show(floorOf(m), t, hushed(t));
    this.made.value =
      t < SHEDS[0] ? soft((t - SETS[0]) / (SETS[1] - SETS[0])) : 1 - unit((t - SHEDS[0]) / (SHEDS[1] - SHEDS[0]));
    this.heat.value = 0.35 + 1.4 * Math.exp(-(((t - 0.54) / 0.08) ** 2));
    this.sword.visible = this.made.value > 0.01;
    if (this.sword.visible) this.lay(body, t);
  }
  /** Over her left palm, then in her right hand. */
  private lay(body: CalamityBody, t: number): void {
    const held = body.root.getObjectByName('Held');
    if (!held) return;
    const { sword, palm, size } = this;
    const [a, b] = this.spare;
    const [hx, hy, hz] = palmOf(body);
    const u = soft((t - TAKEN[0]) / (TAKEN[1] - TAKEN[0]));
    held.matrixWorld.decompose(b.p, b.q, b.s);
    a.q.setFromAxisAngle(T.Object3D.DEFAULT_UP, body.root.rotation.y + 2.6 * (1 - soft(t / TAKEN[1])));
    a.p.set(hx, hy + 4.7 + 0.25 * Math.sin(t * 5), hz).lerp(b.p, u);
    palm.compose(a.p, a.q.slerp(b.q, u), size.setScalar(1));
    sword.matrix.copy(palm);
    sword.updateMatrixWorld(true);
  }
  breathe(s: Brood, m: PaleWidow, body: CalamityBody, t: number): void {
    if (!waltzing(m)) return;
    this.gathers(s, m, palmOf(body), t);
    if (t > SHEDS[0]) this.sheds(s, t);
    snaps(s, palmOf(body), t - WALTZ.snap);
    if (t < WALTZ.stops) this.lines.clear();
    else if (t < WALTZ.runs) this.cuts(s, m, t);
  }
  /** Blood out of the ground and out of them winds itself into her palm. */
  private gathers(s: Brood, m: PaleWidow, [hx, hy, hz]: readonly [number, number, number], t: number): void {
    const { x, z } = m.aim;
    for (let i = 0; i < 90; i++) {
      const u = (t - 0.04 - 0.2 * dice(i, 1)) / 0.27;
      if (u <= 0 || u >= 1) continue;
      const [turn, r] = [dice(i, 2) * TAU, WALTZ.r * Math.sqrt(dice(i, 3))];
      const [fx, fz] =
        i % 3 ? [x + Math.sin(turn) * r, z + Math.cos(turn) * r] : [m.x + Math.sin(turn) * 8, m.z + Math.cos(turn) * 8];
      const v = u * u * (1.6 - 0.6 * u);
      const w = (1 - v) * v * 9;
      const wind = turn + u * 7;
      const fy = floorY(fx, fz) + 0.5;
      const at = (k: number, to: number) => k + (to - k) * v;
      s.sang.blood.gob(
        at(fx, hx) + Math.sin(wind) * w * 0.5,
        at(fy, hy + 0.8) + 5 * v * (1 - v) * 2,
        at(fz, hz) + Math.cos(wind) * w * 0.5,
        (hx - fx) * 2,
        6,
        (hz - fz) * 2,
        0.75 * unit(u * 5),
        0.9,
      );
    }
    // the pool in her hand, before it stands up as a sword
    const pool = unit((t - 0.12) / 0.11) * (1 - unit((t - 0.33) / 0.14));
    if (pool > 0)
      for (let i = 0; i < 9; i++) {
        const w = i * 2.4 + t * 9;
        const r = 0.7 * pool * (i ? 1 : 0);
        s.sang.blood.gob(
          hx + Math.sin(w) * r,
          hy + 0.9 + 0.35 * Math.sin(w * 1.7),
          hz + Math.cos(w) * r,
          0,
          3,
          0,
          1.5 * pool,
          1,
        );
      }
  }
  /** It goes from her hand as petals, from the point down. */
  private sheds(s: Brood, t: number): void {
    const { p } = this.spare[1];
    const up = new T.Vector3().setFromMatrixColumn(this.sword.matrix, 1);
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      const b = t - SHEDS[0] - (SHEDS[1] - SHEDS[0]) * (1 - u);
      if (b <= 0 || b > 0.9) continue;
      const turn = dice(i, 5) * TAU;
      const far = 13 * u;
      const at = [
        p.x + up.x * far + Math.sin(turn) * 4 * b,
        p.y + up.y * far - 5 * b * b,
        p.z + up.z * far + Math.cos(turn) * 4 * b,
      ] as const;
      s.sang.solid.petal(at, turn, b * 5 + i, 1.7 * unit((0.9 - b) * 3), 1.7, 0.5, i);
    }
  }
  /** A line on each from the moment the ribbon passes; while she raises her hand they light up one after another, and
   *  the snap of her fingers draws six more. */
  private cuts(s: Brood, m: PaleWidow, t: number): void {
    const n = m.drinks.length;
    for (const [i, p] of m.drinks.entries()) {
      if (!alivePrey(p)) continue;
      const { x, z } = whereIs(p);
      let since = this.lines.get(p);
      if (since === undefined) {
        since = sliceAt(floorOf(m), x, z);
        this.lines.set(p, since);
      }
      const drawn = unit((t - since) / 0.06);
      if (drawn <= 0) continue;
      const lights = WALTZ.ends + 0.1 + ((WALTZ.snap - WALTZ.ends - 0.3) * i) / Math.max(1, n);
      const dims = t > WALTZ.snap ? 0.3 : 1;
      const lit = dims * (0.75 + 0.9 * Math.exp(-(t - since) * 9) + 1.1 * unit((t - lights) / 0.05));
      slit(s, p, x, z, i, drawn, lit);
      for (const [k, c] of CUTS.entries()) {
        const since = t - c - 0.03 * dice(i, k);
        if (since > 0)
          slit(s, p, x, z, i + 97 * (k + 1), 0.35 + 1.15 * unit(since / 0.045), 0.22 + 1.7 * Math.exp(-since * 16));
      }
    }
  }
}
/** What her fingers strike out of the air: a few petals and a breath of blood. */
function snaps(s: Brood, [x, y, z]: readonly [number, number, number], a: number): void {
  if (a <= 0 || a > 0.7) return;
  camShake(0.05 * Math.exp(-a * 14));
  for (let i = 0; i < 9; i++) {
    const turn = ((i + dice(i, 4)) / 9) * TAU;
    const far = 1.2 + 6 * spent(a * 5);
    const at = [
      x + Math.sin(turn) * far,
      y + 2 * dice(i, 6) * far * 0.3 - 5 * a * a,
      z + Math.cos(turn) * far,
    ] as const;
    s.sang.solid.petal(at, turn, a * 7 + i, 0.75 * unit((0.7 - a) * 4), 0.75, 0.5, i);
  }
}
const palmOf = (body: CalamityBody): readonly [number, number, number] => {
  const at = body.bone('HandL').clone().lerp(body.bone('NailL').clone(), 0.55);
  return [at.x, at.y, at.z];
};
const eye = new T.Vector3();
const lie = new T.Vector3();
/** The line on p: chest, waist or shoulder, each at its own slant. */
export function slit(
  s: Brood,
  p: Pick<Prey, 'kind'>,
  x: number,
  z: number,
  i: number,
  drawn: number,
  lit: number,
): void {
  const big = p.kind === 'man' || p.kind === 'hero' ? 1 : 1.6;
  const y = floorY(x, z) + ((0.75 + 0.65 * dice(i, 7)) * big) / LENS.k;
  eye
    .copy(camera.position)
    .sub(lie.set(x, y, z))
    .normalize();
  const tilt = (dice(i, 8) - 0.5) * 2.1;
  // across the body as it is seen, so that no line is ever end on
  lie.set(eye.z, 0, -eye.x).normalize().multiplyScalar(Math.cos(tilt));
  lie.y = Math.sin(tilt);
  lie.normalize();
  const out = (0.55 * big) / LENS.k;
  s.sang.slits.along(
    x + eye.x * out,
    y + eye.y * out,
    z + eye.z * out,
    0.8,
    ((1.7 * big) / LENS.k) * drawn,
    lie,
    i,
    lit,
  );
}
