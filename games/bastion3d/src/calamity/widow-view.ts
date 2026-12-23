// The widow on screen: her two bodies, the umbrella and the sword that comes out of it, the blood that climbs her
// dress, what moves in her wings, and her retinue.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { ARENA } from './arena.ts';
import { type BloodDial, bloodSheet } from './blood-ink.ts';
import { ROSE } from './blood-kit.ts';
import { bloodBlade, bloodSilk } from './blood-silk.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { unit } from './crags.ts';
import { drip, threadOf } from './crimson-show.ts';
import { calamityModel } from './files.ts';
import { floorY, LENS } from './lens.ts';
import { NightCut } from './night-cut.ts';
import { whereIs } from './prey.ts';
import { RetinueView } from './retinue-view.ts';
import type { PaleWidow } from './widow.ts';

/** Metres from the hilt at which her sword begins to cut and ends. */
const BLADE = { root: 2.6, tip: 13.4 } as const;
/** The umbrella is gone from here on in the first half of her waking; the sword is whole so far into the second. */
const [SHEDS, FORGED] = [2.15, 0.62];
const CUTS = ['Thrust', 'Drink', 'Unfurl', 'Hunt'];
/** Seconds into her death at which she begins to run away, and how long that takes. */
const RUNS = { V12: 2.6, V13: 3.1, lasts: 2.4 } as const;
/** Her eyes from the joint of her head, in metres ahead, up and to each side. */
const EYE = [0.75, 1.05, 0.36] as const;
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
  private readonly hot: BloodDial = uniform(1);
  readonly pale = new CalamityBody('V12', (src) => bloodSilk(src, { foot: this.foot, dye: this.dye, gone: this.gone }));
  readonly crimson = new CalamityBody('V13', (src) => bloodSilk(src, { gone: this.gone, flow: this.flow }));
  private readonly umbrella = dressed('W14', (src) => bloodSilk(src, {}));
  private readonly sword = dressed('W15', (src) => bloodBlade(src, this.hot));
  private readonly cut = new NightCut(bloodSheet);
  private readonly retinue = new RetinueView();
  private readonly size = new T.Vector3();
  private readonly root = new T.Vector3();
  private readonly tip = new T.Vector3();
  private readonly eye = new T.Vector3();

  constructor() {
    this.group.add(this.umbrella, this.sword, this.cut.mesh, this.retinue.group);
  }
  hide(): void {
    this.umbrella.visible = this.sword.visible = this.cut.mesh.visible = false;
    this.retinue.hide();
  }
  show(m: PaleWidow, dt: number, a: number, lag: number): void {
    this.retinue.show(m.retinue, dt, a, lag);
    const t = Math.max(0, m.t - lag);
    const body = m.awake ? this.crimson : this.pale;
    if (!body.show(m, dt, a, lag)) {
      this.cut.forget();
      return;
    }
    const { clip } = m;
    this.foot.value = body.root.position.y;
    this.dye.value = clip === 'Redden' ? unit((t - 0.55) / 1.45) : 0;
    this.gone.value = m.down ? unit((t - RUNS[m.awake ? 'V13' : 'V12']) / RUNS.lasts) : 0;
    this.kindle(m, t, dt);
    if (!m.down && !aloft(clip, t)) body.mark(m, [0], m.awake ? 4.4 : 4);
    this.arm(m, body, t, dt);
  }
  /** The umbrella or the sword in her hand, and what the sword leaves in the air. */
  private arm(m: PaleWidow, body: CalamityBody, t: number, dt: number): void {
    const { clip } = m;
    const held = m.awake ? this.sword : this.umbrella;
    const made = clip === 'Unfurl' ? unit((t - 0.15) / (FORGED - 0.15)) : 1;
    held.visible = !(clip === 'Redden' && t > SHEDS) && made > 0 && this.gone.value < 0.7;
    this.hold(body, held, made * (1 - unit(this.gone.value * 1.6)));
    this.root.set(0, BLADE.root, 0).applyMatrix4(this.sword.matrix);
    this.tip.set(0, BLADE.tip, 0).applyMatrix4(this.sword.matrix);
    if (m.awake)
      this.cut.follow(dt, this.root, this.tip, CUTS.includes(clip) && made >= 1 && !(clip === 'Hunt' && t < 0.84));
    else this.cut.forget();
  }
  /** What moves in her wings and her blade: more before a blow, and after a drink. */
  private kindle(m: PaleWidow, t: number, dt: number): void {
    const hit = m.clipOf().hits?.[0] ?? 0;
    const rise = hit && t < hit ? (t / hit) ** 2 : hit ? Math.exp(-(t - hit) * 1.6) : 0;
    const want = m.down ? 0.2 : 0.75 + 1.1 * rise + (m.clip === 'Drink' && t > hit ? 0.9 : 0);
    const ease = 1 - Math.exp(-dt * 10);
    this.flow.value += (want - this.flow.value) * ease;
    this.hot.value += (want * 1.1 - this.hot.value) * ease;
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
    this.cut.draw();
    this.retinue.breathe(s, m.retinue, now);
    if (m.buried) return;
    if (m.down) {
      s.sang.spill(m.x, m.z, 7, 3, unit((m.t - 1.2) / 8) * 0.95);
      return;
    }
    if (!m.awake) return;
    if (m.clip !== 'Unfurl' || m.t > 0.7) this.eyes(s, m);
    const { y } = this.crimson.root.position;
    if (!aloft(m.clip, m.t)) drip(s, m.x, y + 2, m.z, now, 5);
    if (m.clip !== 'Drink' || !m.drinks.length) return;
    const pull = unit((m.t - 0.4) / 1.22);
    const at = this.tip.clone().lerp(this.root, 0.25 + 0.5 * pull);
    for (const [i, p] of m.drinks.entries()) {
      const { x: px, z: pz } = whereIs(p);
      threadOf(s, at.toArray(), [px, floorY(px, pz) + 1.2 / LENS.k, pz], pull, i * 7 + 1, ARENA.time);
    }
  }
  private eyes(s: Brood, m: PaleWidow): void {
    const head = this.crimson.root.getObjectByName('Head');
    if (!head) return;
    const { eye } = this;
    const own = head.getWorldScale(new T.Vector3()).x;
    for (const side of [1, -1]) {
      const p = eye
        .set(EYE[0], EYE[1], EYE[2] * side)
        .divideScalar(own)
        .applyMatrix4(head.matrixWorld);
      s.air.glow(p.x, p.y, p.z, 0.75, ROSE, 0.85 + 0.15 * Math.sin(m.t * 3));
    }
  }
}
const aloft = (clip: string, t: number): boolean =>
  clip === 'Birth' || (clip === 'Hunt' && t > 0.4 && t < 1.5) || (clip === 'Banquet' && t > 2.3 && t < 3);
