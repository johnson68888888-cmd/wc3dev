// The crowned stag in the lab: no match keeps his casts here, so they are noted from the lab's clock, and he runs his
// charge down the clearing.
import type * as T from 'three/webgpu';
import { Snd } from '../audio/sound.ts';
import { castPhase } from '../data/stag-beat.ts';
import { stagBeat } from '../data/stag-sound.ts';
import { HORN_RUSH, STAG_CAST, STAG_CASTS } from '../data/thornwood-skills.ts';
import { castLength, strikeAfter } from '../thornwood/stag.ts';
import type { Moment } from '../thornwood/woodland-fx.ts';
import { StagWork } from '../thornwood/woodland-stag.ts';
import { groundY } from '../world/heights.ts';
import type { LabFx, Work } from './woodland-kit.ts';

export class StagShow implements Work {
  private readonly root: T.Object3D;
  private readonly home: T.Vector3;
  private readonly marks = STAG_CASTS.map(() => ({ x: 0, z: 0, yaw: 0, at: -100, run: 0 }));
  private readonly work: StagWork;

  constructor(root: T.Object3D) {
    this.root = root;
    this.home = root.position.clone();
    this.work = new StagWork(root, this.marks);
  }

  draw(fx: LabFx, m: Moment): void {
    if (m.jump) for (const mark of this.marks) mark.at = -100;
    if (m.cast >= 0) this.cast(m);
    const live = m.cast >= 0 && m.cast < castLength(m.skill);
    this.work.draw(fx, live ? { ...m, phase: castPhase(m.skill, m.cast) } : m);
  }

  private cast(m: Moment) {
    const beat = stagBeat(m.skill, m.cast, m.dt);
    if (beat) Snd.playCue(...beat);
    const rush = m.skill === STAG_CAST.rush;
    const mark = this.marks[m.skill];
    const strike = strikeAfter(m.skill);
    const at = m.t - m.cast + strike;
    // the same cast gives the same time but for rounding
    if (Math.abs(at - mark.at) > 0.02)
      Object.assign(mark, { x: this.home.x, z: this.home.z, yaw: this.root.rotation.y, at, run: HORN_RUSH.run });
    if (!rush) return;
    const u = m.cast < m.duration ? Math.min(1, Math.max(0, (m.cast - strike) / HORN_RUSH.dash)) : 0;
    const { position } = this.root;
    position.x = this.home.x + Math.sin(mark.yaw) * HORN_RUSH.run * u;
    position.z = this.home.z + Math.cos(mark.yaw) * HORN_RUSH.run * u;
    position.y = groundY(position.x, position.z);
    this.root.updateMatrixWorld(true);
  }
}
