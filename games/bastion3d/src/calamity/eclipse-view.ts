// The fallen emperor on screen: his two bodies, the one sword in his hand, the night it cuts and the stone in his
// chest.
import { float, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { FACETS, GROWN, SUNDER } from '../data/calamity-eclipse.ts';
import { VAULTS } from '../data/calamity-sun.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { NIGHT_VIOLET, unit } from './crags.ts';
import { STONE_BURSTS } from './crystal-show.ts';
import type { FallenEmperor } from './eclipse.ts';
import { calamityModel } from './files.ts';
import { seamOmen } from './firmament-show.ts';
import { nightStone } from './night-stone.ts';
import { SoulFire } from './soul-fire.ts';
import { BRAND, BRANDED } from './sword-fire.ts';
import { SwordFlame } from './sword-flame.ts';
import { WAKING_AT } from './waking-show.ts';

/** Until then in his waking the sword goes from one body to the other and cuts nothing. */
const TORN = 1.62;
const BLOWS = ['Cleave', 'Rift', 'Starfall', 'Sunder', 'Arise', 'Birth', 'Reap', 'Flash', 'Pyre', 'Blades', 'Seven'];
/** Seconds into its clip at which a blow lets the light in him go. */
const LOOSE: Readonly<Record<string, number>> = {
  Cleave: 0.74,
  Rift: 0.92,
  Quills: 0.94,
  Starfall: 1.4,
  Sunder: 1.98,
  Reap: 0.6,
  Flash: 0.5,
  Pyre: 0.9,
  Blades: 0.8,
  Seven: 2,
};

/** Inside the crystal, or too fast to be seen. */
const unseen = (clip: string, t: number): boolean =>
  (clip === 'Birth' && t < STONE_BURSTS) ||
  (clip === 'Flash' && t > 0.56 && t < 1.3) ||
  (clip === 'Seven' && t > 0.55 && t < 1.48);
const within = (t: number, a: number, b: number): number => unit((t - a) / (b - a));
/** The second half of his waking: he comes together out of the fire, takes the hilt, and his old body is ash. */
const ARISE = { whole: 0.75, takes: [1.44, 1.6], ash: [1.5, 2.55] } as const;
/** The fire of six shadows comes back into the sword, and goes out of it with the cut. */
const whitens = (t: number): number => 1 + 2.2 * (t < 2 ? within(t, 1.6, 1.95) : Math.exp(-(t - 2) * 5));
/** How much fire is in his sword: 1 as a rule. */
const drunk = (m: FallenEmperor, t: number): number =>
  !m.awake || m.down ? 0 : m.clip === 'Arise' ? within(t, 1.44, 1.7) : m.clip === 'Seven' ? whitens(t) : 1;
const aloft = (clip: string, t: number): boolean =>
  clip === 'Birth' ||
  (clip in VAULTS && t > VAULTS[clip][0] + 0.1 && t < VAULTS[clip][1]) ||
  (clip === 'Starfall' && t > 0.6 && t < 1.3);
export class EclipseBody {
  readonly group = new T.Group();
  private readonly glow = uniform(0.3);
  /** His first body burns from the wound outwards and goes to ash; the second comes together out of it. */
  private readonly char = uniform(0);
  private readonly wound = uniform(new T.Vector3());
  private readonly ash = uniform(0);
  private readonly unmade = uniform(0);
  readonly fallen = new CalamityBody('N01', (src) =>
    nightStone(src, { glow: this.glow, gone: this.ash, char: this.char, wound: this.wound }),
  );
  readonly god = new CalamityBody('N02', (src) =>
    nightStone(src, { glow: this.glow, sun: float(1), gone: this.unmade, soul: true }),
  );
  private readonly soul = new SoulFire(this.god.root);
  /** His sword's own light goes over to gold with him. */
  private readonly gilt = uniform(0);
  private readonly flame = new SwordFlame();
  private readonly sword = calamityModel('W03').scene;
  private readonly root = new T.Vector3();
  private readonly tip = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly taken = new T.Matrix4();
  private readonly at = new T.Vector3();
  private readonly at0 = new T.Vector3();
  private readonly size0 = new T.Vector3();
  private readonly turn = new T.Quaternion();
  private readonly turn0 = new T.Quaternion();

  constructor() {
    this.group.add(this.sword);
    this.sword.matrixAutoUpdate = false;
    this.sword.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
        o.material = nightStone(o.material, { glow: this.glow, sun: this.gilt, hot: this.flame.burn });
    });
    this.sword.add(this.flame.mesh);
  }
  hide(): void {
    this.sword.visible = false;
  }
  show(m: FallenEmperor, dt: number, a: number, lag: number, s: Brood): void {
    const body = m.awake ? this.god : this.fallen;
    const { clip } = m;
    const t = Math.max(0, m.t - lag);
    const size = m.awake ? GROWN : 1;
    body.root.scale.setScalar(size);
    if (!body.show(m, dt, a, lag)) return;
    this.gilt.value = s.cut.sun.value = m.awake ? 1 : 0;
    // inside the crystal only his sword is to be seen, once its point is through
    const hidden = unseen(clip, t);
    body.root.visible = !hidden;
    this.sword.visible = !hidden || (clip === 'Birth' && t > 0.86);
    if (!m.down && !hidden && !aloft(clip, t)) body.mark(m, [0], 3.4);
    const { burn } = this.flame;
    burn.value += (drunk(m, t) - burn.value) * (1 - Math.exp(-dt * 16));
    this.wake(m, t);
    this.hold(body, size, m.awake);
    if (clip === 'Arise') this.torn(t);
    this.reach();
    this.flame.follow(this.sword.matrix, dt);
    if (hidden) s.cut.forget();
    this.kindle(m, t, dt);
    if (m.awake) this.soul.follow(Math.min(1.5, 0.62 + this.glow.value * 0.4) * this.lives(m), dt);
    s.cut.follow(
      dt,
      this.root,
      this.tip,
      BLOWS.includes(clip) && !hidden && !(clip === 'Arise' && t < TORN) && !(clip === 'Seven' && t > 2.4),
    );
  }
  /** His old body stays where it knelt until it is blown away. */
  private wake(m: FallenEmperor, t: number): void {
    const { clip } = m;
    const [first, second] = [clip === 'Shroud', clip === 'Arise'];
    if (first && t < WAKING_AT.stabbed) this.wound.value.copy(this.fallen.bone('Chest'));
    this.char.value = first ? within(t, WAKING_AT.stabbed, WAKING_AT.knelt) : second ? 1 : 0;
    this.ash.value = second ? within(t, ...ARISE.ash) : 0;
    this.unmade.value = second ? 1 - within(t, 0.05, ARISE.whole) : 0;
    if (second) this.fallen.root.visible = this.ash.value < 1;
  }
  /** Until he tears it out the sword is in the body he left. */
  private torn(t: number): void {
    const u = within(t, ...ARISE.takes);
    if (u >= 1) return;
    const { sword } = this;
    this.taken.copy(sword.matrix).decompose(this.at, this.turn, this.size);
    this.hold(this.fallen, 1, false);
    sword.matrix.decompose(this.at0, this.turn0, this.size0);
    const w = u * u * (3 - 2 * u);
    sword.matrix.compose(this.at0.lerp(this.at, w), this.turn0.slerp(this.turn, w), this.size0.lerp(this.size, w));
    sword.matrixWorldNeedsUpdate = true;
    sword.updateMatrixWorld(true);
  }
  private reach(): void {
    this.root.set(0, BRAND.root, 0).applyMatrix4(this.sword.matrix);
    this.tip.set(0, BRAND.tip, 0).applyMatrix4(this.sword.matrix);
  }
  /** The fire in him comes last of all as he is made, and goes out with him. */
  private lives(m: FallenEmperor): number {
    if (m.down) return Math.exp(-m.t * 1.6);
    return m.clip === 'Arise' ? within(m.t, ARISE.whole, ARISE.whole + 0.5) : 1;
  }
  /** The light in the stone: with every wound-up blow it rises, and it stays with each facet. */
  private kindle(m: FallenEmperor, t: number, dt: number): void {
    const { clip } = m;
    const loose = LOOSE[clip] ?? 0;
    const peak = m.awake ? 0.7 : 1;
    const rise =
      loose && t < loose ? (t / loose) ** 2 * 1.4 * peak : loose ? 1.8 * peak * Math.exp(-(t - loose) * 2.5) : 0;
    const wakes = clip === 'Shroud' ? (t / 1.5) * 1.5 : clip === 'Arise' ? 2 * Math.exp(-t) : 0;
    const calm = m.down ? 0.3 * Math.exp(-m.t) : (m.awake ? 0.95 : 0.55) + 0.22 * m.facets;
    this.glow.value += (calm + rise + wakes - this.glow.value) * (1 - Math.exp(-dt * 14));
  }
  /** The sword goes where the hand is; the hand's own scale does not. */
  private hold(body: CalamityBody, grown: number, awake: boolean): void {
    body.bone('Blade');
    const bone = body.root.getObjectByName('Blade');
    if (!bone) return;
    const { sword, size } = this;
    sword.matrix.copy(bone.matrixWorld);
    size.setFromMatrixScale(sword.matrix);
    const [thick, long] = awake ? BRANDED : [1, 1];
    sword.matrix.scale(size.set((grown * thick) / size.x, (grown * long) / size.y, (grown * thick) / size.z));
    sword.matrixWorldNeedsUpdate = true;
    sword.updateMatrixWorld(true);
  }
  breathe(s: Brood, m: FallenEmperor): void {
    s.cut.draw();
    if (m.down || m.buried || (m.clip === 'Birth' && m.t < STONE_BURSTS)) return;
    if (m.awake) {
      if (this.god.root.visible) this.soul.shine(s);
      return;
    }
    const p = this.fallen.bone('Chest');
    const [dx, dz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const full = m.facets >= FACETS.full ? 0.35 : 0;
    s.air.glow(
      p.x + dx * 1.6,
      p.y + 0.6,
      p.z + dz * 1.6,
      1.3 + 0.3 * m.facets,
      NIGHT_VIOLET,
      0.12 + 0.12 * m.facets + full,
    );
    const warn = (m.t - SUNDER.warns) / (LOOSE.Sunder - SUNDER.warns);
    if (m.clip === 'Sunder' && warn > 0 && warn < 1) seamOmen(s, m, warn, [SUNDER.from, SUNDER.to], NIGHT_VIOLET);
  }
}
