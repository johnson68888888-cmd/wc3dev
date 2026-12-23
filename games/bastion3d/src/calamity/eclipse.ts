// The fallen emperor in the fight: how his moves are aimed, how he leaves the ground and the crystal, and how he wakes
// as the eclipsed god. What each move does to its victims is in eclipse-acts.ts.

import type { Nature } from '../data/calamity.ts';
import {
  CLEAVE,
  ECLIPSE,
  type EclipseMove,
  eclipseClip,
  FALLEN_NATURE,
  NIGHT_RIFT,
  QUILLS,
  STAR_STEP,
  SUNDER,
} from '../data/calamity-eclipse.ts';
import { FLASH, GOD_NATURE, REAP, type SunMove, VAULTS } from '../data/calamity-sun.ts';
import { Calamity } from './calamity.ts';
import { chooseCut, duringCut, landCut } from './eclipse-acts.ts';
import { NEST } from './nest.ts';
import { alivePrey, type Prey, thickOf } from './prey.ts';
import { duringSever, vaulted } from './sun-acts.ts';

const NEAR: Readonly<Record<string, number>> = {
  Cleave: CLEAVE.reach * 0.7,
  Rift: NIGHT_RIFT.to * 0.65,
  Quills: QUILLS.far * 0.75,
  Starfall: STAR_STEP.far * 0.85,
  Sunder: SUNDER.to * 0.6,
  Reap: REAP.to * 0.6,
  Pyre: 14,
  Blades: 18,
  Flash: FLASH.far * 0.75,
  Seven: 19,
};
/** Moves that go for the thick of them. */
const THICK = { Flash: 1, Blades: 1, Seven: 1 };
/** Moves that choose their line before the first blow falls. */
const WARNS: Readonly<Record<string, number>> = { Sunder: SUNDER.warns };
/** Seconds into the leap between which he is out of sight and crosses to his mark. */
const CROSS = [0.86, 1.12] as const;
/** The same for the blow in which he is nowhere. */
const GONE = [0.55, 1.28] as const;
const LEAPS = eclipseClip('Starfall').hits?.[0] ?? 0;

export class FallenEmperor extends Calamity {
  /** Facets of the stone in his chest that are lit. */
  facets = 0;
  /** Where he stood as the running move began. */
  readonly left = { x: 0, z: 0 };
  private readonly first: Nature;

  constructor(x: number, z: number, yaw: number, nature = FALLEN_NATURE) {
    super(nature, x, z, yaw);
    this.first = nature;
  }

  get awake(): boolean {
    return this.nature.id === 'N02';
  }
  /** Until the crystal opens there is nobody to strike. */
  override get buried(): boolean {
    return this.drill === 'birth' && this.clip !== 'Birth';
  }
  override start(move: string): void {
    super.start(move);
    Object.assign(this.left, { x: this.x, z: this.z });
  }
  protected override follow(dt: number, hit: number): void {
    const { mark, clip } = this;
    if (clip !== 'Starfall') super.follow(dt, WARNS[clip] ?? hit);
    if (clip in THICK && mark && this.t < hit - 0.12 && alivePrey(mark)) Object.assign(this.aim, thickOf(mark));
    if (clip !== 'Starfall' || !mark || this.t >= CROSS[0] - 0.1 || !alivePrey(mark)) return;
    const { x, z } = thickOf(mark);
    this.face(x, z, dt);
    const d = Math.min(STAR_STEP.far, Math.max(STAR_STEP.near, Math.hypot(x - this.x, z - this.z)));
    this.aim.x = this.x + Math.sin(this.yaw) * d;
    this.aim.z = this.z + Math.cos(this.yaw) * d;
  }
  protected near(move: string): number {
    return NEAR[move] ?? this.nature.close;
  }
  protected choose(mark: Prey): EclipseMove | SunMove | undefined {
    return chooseCut(this, mark);
  }
  protected land(k: number): void {
    landCut(this, k);
  }
  protected during(was: number): void {
    if (this.clip === 'Starfall' && this.t > LEAPS) this.cross();
    if (this.clip === 'Flash' && this.t > GONE[0]) this.slip();
    if (this.clip in VAULTS && this.t > VAULTS[this.clip][0])
      Object.assign(this, vaulted(this.clip, this.t, this.left, this.aim, this.yaw));
    duringSever(this, this.t - was);
    duringCut(this, was);
  }
  /** Through all of them, and out behind. */
  private slip(): void {
    const u = Math.min(1, (this.t - GONE[0]) / (GONE[1] - GONE[0]));
    const { past } = FLASH;
    this.x = this.left.x + (this.aim.x + Math.sin(this.yaw) * past - this.left.x) * u;
    this.z = this.left.z + (this.aim.z + Math.cos(this.yaw) * past - this.left.z) * u;
  }
  private cross(): void {
    const u = Math.min(1, Math.max(0, (this.t - CROSS[0]) / (CROSS[1] - CROSS[0])));
    const ahead = STAR_STEP.ahead;
    const [s, c] = [Math.sin(this.yaw) * ahead, Math.cos(this.yaw) * ahead];
    this.x = this.left.x + (this.aim.x - s - this.left.x) * u;
    this.z = this.left.z + (this.aim.z - c - this.left.z) * u;
  }
  protected override think(dt: number): void {
    if (!this.awake && this.drill === 'free' && this.hp < this.nature.hp * ECLIPSE.wakes) this.awaken();
    else super.think(dt);
  }
  override awaken(): void {
    if (this.first === GOD_NATURE) this.stand();
    else {
      this.nature = FALLEN_NATURE;
      this.begin('Shroud');
    }
  }
  protected override finish(): void {
    if (this.clip === 'Shroud') {
      this.nature = GOD_NATURE;
      this.begin('Arise');
      return;
    }
    if (this.clip === 'Birth') this.drill = 'free';
    super.finish();
    if (this.drill === 'awaken') this.rest = 3;
  }
  protected override renew(): void {
    super.renew();
    this.nature = this.first;
    this.facets = 0;
  }
  comeOut(): void {
    if (NEST.state !== 'out') return;
    this.x = NEST.x + Math.sin(this.yaw) * NEST.stands;
    this.z = NEST.z + Math.cos(this.yaw) * NEST.stands;
    [this.px, this.pz] = [this.x, this.z];
    this.begin('Birth');
  }
}
/** The same one, awake from the start. */
export class EclipsedGod extends FallenEmperor {
  constructor(x: number, z: number, yaw: number) {
    super(x, z, yaw, GOD_NATURE);
  }
}
