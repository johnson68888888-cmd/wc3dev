// The widow on screen: her two bodies, the umbrella, the crystal her fingers grow when she strikes, the lance over her
// hand, the threads she pulls, the blood that climbs her dress, and her retinue.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { ARENA } from './arena.ts';
import { birthShow } from './birth-show.ts';
import type { BloodDial } from './blood-ink.ts';
import { bloodSilk } from './blood-silk.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { unit } from './crags.ts';
import { drip, threadOf } from './crimson-show.ts';
import { calamityModel } from './files.ts';
import { floorY, LENS } from './lens.ts';
import { airOf, whereIs } from './prey.ts';
import { RetinueView } from './retinue-view.ts';
import { FORMS, type PaleWidow } from './widow.ts';

/** Taut cloth: the folds painted into its normals do not meet from one scrap of the mesh to the next. */
function clothOfUmbrella(src: T.MeshStandardMaterial): T.Material {
  const own = src.clone();
  own.normalMap = own.roughnessMap = own.metalnessMap = null;
  const m = bloodSilk(own, {});
  if (m instanceof T.MeshStandardNodeMaterial) Object.assign(m, { roughness: 0.62, metalness: 0.1 });
  return m;
}
/** Seconds into the first half of her waking at which the umbrella is gone: the bud has shut round it. */
const SHEDS = 1.3;
/** Seconds during which her fingers are claws of crystal, by move. */
const CLAWED: Readonly<Record<string, readonly [from: number, to: number]>> = {
  Talons: [0.1, 1.05],
  Rip: [0.06, 1.05],
  Puppets: [0.12, 2],
  Unfurl: [1.35, 2.3],
};
/** Seconds into her death at which she begins to run away, and how long that takes. */
const RUNS = { V12: 2.6, V13: 3.1, lasts: 2.4 } as const;
function dressed(id: string, skin: (src: T.MeshStandardMaterial) => T.Material): T.Object3D {
  const own = calamityModel(id).scene;
  own.matrixAutoUpdate = false;
  own.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) o.material = skin(o.material);
  });
  return own;
}
export class WidowBody {
  readonly group = new T.Group();
  private readonly foot: BloodDial = uniform(0);
  private readonly dye: BloodDial = uniform(0);
  private readonly gone: BloodDial = uniform(0);
  private readonly flow: BloodDial = uniform(1);
  private readonly lit: BloodDial = uniform(1);
  readonly pale = new CalamityBody('V12', (src) => bloodSilk(src, { foot: this.foot, dye: this.dye, gone: this.gone }));
  readonly crimson = new CalamityBody('V13', (src) =>
    bloodSilk(src, { gone: this.gone, flow: this.flow, eyes: this.lit }),
  );
  private readonly umbrella = dressed('W14', clothOfUmbrella);
  private readonly retinue = new RetinueView();
  private readonly size = new T.Vector3();

  constructor() {
    // its cloth is one skin seen from both sides: its own shadow on itself would only flicker
    this.umbrella.traverse((o) => {
      o.receiveShadow = false;
    });
    this.group.add(this.umbrella, this.retinue.group);
  }
  hide(): void {
    this.umbrella.visible = false;
    this.retinue.hide();
  }
  show(m: PaleWidow, dt: number, a: number, lag: number): void {
    this.retinue.show(m.retinue, dt, a, lag);
    const t = Math.max(0, m.t - lag);
    const body = m.awake ? this.crimson : this.pale;
    if (!body.show(m, dt, a, lag)) {
      // the bats need to know where they are to meet
      if (m.clip === 'Birth') body.show({ ...shownAt(m), buried: false }, dt, a, lag);
      body.root.visible = false;
      return;
    }
    const { clip } = m;
    this.foot.value = body.root.position.y;
    this.dye.value = clip === 'Redden' ? unit((t - 0.1) / 1.25) : 0;
    this.gone.value = this.lost(m, t);
    this.kindle(m, t, dt);
    if (!m.down && !aloft(clip, t)) body.mark(m, [0], m.awake ? 4.4 : 4);
    this.arm(m, body, t);
  }
  /** How much of her is not there: she forms out of the bats, and runs away as blood. */
  private lost(m: PaleWidow, t: number): number {
    if (m.down) return unit((t - RUNS[m.awake ? 'V13' : 'V12']) / RUNS.lasts);
    return m.clip === 'Birth' ? 1 - unit((t - FORMS) / 0.55) : 0;
  }
  private arm(m: PaleWidow, body: CalamityBody, t: number): void {
    const { clip } = m;
    const made = clip === 'Birth' ? unit((t - FORMS - 0.25) / 0.35) : 1;
    this.umbrella.visible = !m.awake && !(clip === 'Redden' && t > SHEDS) && made > 0 && this.gone.value < 0.7;
    if (this.umbrella.visible) this.hold(body, this.umbrella, made * (m.down ? 1 - unit(this.gone.value * 1.6) : 1));
  }
  /** What moves in her wings and her eyes: more before a blow. */
  private kindle(m: PaleWidow, t: number, dt: number): void {
    const hit = m.clipOf().hits?.[0] ?? 0;
    const rise = hit && t < hit ? (t / hit) ** 2 : hit ? Math.exp(-(t - hit) * 1.6) : 0;
    const want = m.down ? 0.2 : 0.75 + 1.1 * rise + (m.clip === 'Puppets' && t > hit ? 0.9 : 0);
    const ease = 1 - Math.exp(-dt * 10);
    this.flow.value += (want - this.flow.value) * ease;
    const eyes = m.down ? 1 - unit(t / 1.4) : m.clip === 'Unfurl' ? unit((t - 0.7) / 0.4) : 0.8 + 0.4 * rise;
    this.lit.value += (eyes - this.lit.value) * ease;
  }
  private hold(body: CalamityBody, thing: T.Object3D, long: number): void {
    const bone = body.root.getObjectByName('Held');
    if (!bone) return;
    thing.matrix.copy(bone.matrixWorld);
    const { size } = this;
    size.setFromMatrixScale(thing.matrix);
    thing.matrix.scale(size.set(1 / size.x, Math.max(0.02, long) / size.y, 1 / size.z));
    thing.updateMatrixWorld(true);
  }
  breathe(s: Brood, m: PaleWidow, now: number): void {
    this.retinue.breathe(s, m.retinue, now);
    const body = m.awake ? this.crimson : this.pale;
    if (m.clip === 'Birth') birthShow(s, m.t, body.bone('Chest').toArray());
    if (m.buried) return;
    if (m.down) {
      s.sang.spill(m.x, m.z, 7, 3, unit((m.t - 1.2) / 8) * 0.95);
      return;
    }
    this.claws(s, m, body);
    if (!m.awake) return;
    const { y } = body.root.position;
    if (!aloft(m.clip, m.t)) drip(s, m.x, y + 2, m.z, now, 5);
    if (m.clip === 'Lance') this.lance(s, m, now);
    if (m.clip === 'Puppets') this.pull(s, m);
  }
  /** Five claws of crystal on from her finger tips; the pale one has only her left hand free. */
  private claws(s: Brood, m: PaleWidow, body: CalamityBody): void {
    const span = CLAWED[m.clip];
    if (!span) return;
    const long = 8 * unit((m.t - span[0]) / 0.14) * unit((span[1] - m.t) / 0.16);
    if (long <= 0.05) return;
    for (const hand of m.awake ? ['L', 'R'] : ['L']) {
      const { tip, way, side } = this.fingers(body, hand);
      for (let i = 0; i < 5; i++) {
        const off = (i - 2) * 0.42;
        const own = long * [0.7, 0.95, 1, 0.92, 0.72][i];
        const dir = way
          .clone()
          .addScaledVector(side, off * 0.3)
          .normalize();
        const p = tip
          .clone()
          .addScaledVector(side, off)
          .addScaledVector(dir, own * 0.38);
        s.sang.glass.put('shard', p.toArray(), dir.toArray(), i, own, own * 0.34, 0.5, 0);
      }
    }
  }
  /** Where the fingers of a hand end, which way they point, and which way they lie beside each other. */
  private fingers(body: CalamityBody, hand: string): { tip: T.Vector3; way: T.Vector3; side: T.Vector3 } {
    const root = body.bone(`Hand${hand}`).clone();
    const nail = body.root.getObjectByName(`Nail${hand}`);
    const tip = body.bone(`Nail${hand}`).clone();
    const way = tip.clone().sub(root).normalize();
    const side = new T.Vector3(1, 0, 0);
    if (nail) side.setFromMatrixColumn(nail.matrixWorld, 0);
    side.addScaledVector(way, -side.dot(way)).normalize();
    return { tip, way, side };
  }
  /** It grows out of what streams together over her hand, and points where it will go. */
  private lance(s: Brood, m: PaleWidow, now: number): void {
    const hit = m.clipOf().hits?.[0] ?? 1;
    const grown = unit((m.t - 0.16) / 0.5);
    if (grown <= 0 || m.t >= hit) return;
    const { tip } = this.fingers(this.crimson, 'R');
    const way = new T.Vector3(m.aim.x, floorY(m.aim.x, m.aim.z) - 2, m.aim.z).sub(tip).normalize();
    const long = 32 * grown ** 0.7;
    const at = tip.clone().addScaledVector(way, 2 * grown);
    s.sang.solid.lance(at.toArray(), way.toArray(), long, 38 * grown ** 0.4, now * 5, 0.5 + 1.6 * unit(m.t / hit) ** 3);
    for (let i = 0; i < 16; i++) {
      const u = (now * 2.2 + i * 0.23) % 1;
      const w = i * 2.4 + u * 5;
      const r = 7 * (1 - u);
      const p = at.clone().addScaledVector(way, (((i * 7) % 16) / 16 - 0.5) * long);
      s.sang.blood.gob(
        p.x + Math.sin(w) * r,
        p.y + Math.cos(w) * r * 0.6,
        p.z + Math.cos(w) * r,
        0,
        4,
        0,
        0.8 * u * (1 - grown * 0.5),
        0.9,
      );
    }
  }
  /** A thread from each finger to somebody who hangs on it. */
  private pull(s: Brood, m: PaleWidow): void {
    const [bites = 0, lets = 0] = m.clipOf().hits ?? [];
    if (!m.drinks.length || m.t < bites || m.t > lets) return;
    const tight = unit((m.t - bites) / 0.35);
    const hands = ['L', 'R'].map((h) => this.fingers(this.crimson, h));
    for (const [i, p] of m.drinks.entries()) {
      const { x: px, z: pz } = whereIs(p);
      const { tip, way, side } = hands[i % 2];
      const from = tip
        .clone()
        .addScaledVector(side, (((i >> 1) % 5) - 2) * 0.55)
        .addScaledVector(way, 3.2);
      const up = p.s ? airOf(p.s, ARENA.time) : 0;
      const to = [px, floorY(px, pz) + (1.4 + up) / LENS.k, pz];
      threadOf(s, from.toArray(), to, tight, i * 7 + 1, ARENA.time);
    }
  }
}
/** What a body needs of her while she is not yet to be seen. */
const shownAt = (m: PaleWidow) => ({
  x: m.x,
  z: m.z,
  yaw: m.yaw,
  px: m.px,
  pz: m.pz,
  pyaw: m.pyaw,
  clip: m.clip,
  t: m.t,
  rate: m.rate,
  walked: m.walked,
  clipOf: () => m.clipOf(),
});
const aloft = (clip: string, t: number): boolean => clip === 'Birth' || (clip === 'Banquet' && t > 2.3 && t < 3.2);
