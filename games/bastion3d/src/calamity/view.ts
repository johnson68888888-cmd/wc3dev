// The calamities' fight on screen, drawn once a frame from the step's records.
import * as T from 'three/webgpu';
import type { CalamityId } from '../data/calamity.ts';
import { CAM } from '../render/camera.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOLDIER_LIFT } from '../units/lift.ts';
import { ARENA } from './arena.ts';
import { Brood } from './brood.ts';
import { type Calamity, HUNTERS } from './calamity.ts';
import type { CalamityBody } from './calamity-body.ts';
import { FallenEmperor } from './eclipse.ts';
import { EclipseBody } from './eclipse-view.ts';
import { BoneEmperor } from './emperor.ts';
import { EmperorBody } from './emperor-view.ts';
import { EngineGod } from './engine.ts';
import { EngineBody } from './engine-view.ts';
import { hearCalamities } from './heard.ts';
import { openJaws, sunkBy } from './jaws-show.ts';
import { LENS, ownX, ownZ } from './lens.ts';
import { throughLens } from './lens-ink.ts';
import { Matriarch } from './matriarch.ts';
import { MatriarchBody } from './matriarch-view.ts';
import { NestView } from './nest-show.ts';
import { drawOmens } from './omen-show.ts';
import { airOf } from './prey.ts';
import { stilled } from './stilled.ts';
import { slabLift } from './uproot-show.ts';
import { PaleWidow } from './widow.ts';
import { WidowBody } from './widow-view.ts';

export class CalamityView {
  readonly group = new T.Group();
  readonly brood = new Brood();
  private readonly matriarch = new MatriarchBody();
  private readonly emperor = new EmperorBody();
  private readonly eclipse = new EclipseBody();
  private readonly widow = new WidowBody();
  private readonly engine = new EngineBody();
  readonly bodies: Readonly<Record<CalamityId, CalamityBody>> = {
    M33: this.matriarch.body,
    K24: this.emperor.body,
    N01: this.eclipse.fallen,
    N02: this.eclipse.god,
    V12: this.widow.pale,
    V13: this.widow.crimson,
    R01: this.engine.body,
  };
  private readonly nest = new NestView();
  /** Effects may be switched off to measure them. */
  effects = true;

  constructor() {
    this.group.add(this.nest.group, this.brood.group, this.eclipse.group, this.widow.group);
    for (const b of Object.values(this.bodies)) this.group.add(b.root);
    SOLDIER_LIFT.of = (s) => {
      let deep = 0;
      const [x, z] = [ownX(s.x), ownZ(s.z)];
      for (const o of openJaws()) deep = Math.max(deep, sunkBy(o, Math.hypot(x - o.x, z - o.z), ARENA.time));
      return Math.max(airOf(s, ARENA.time), slabLift(x, z, ARENA.time) * LENS.k) - deep * LENS.k;
    };
  }
  private show(m: Calamity, gdt: number, a: number, lag: number): void {
    if (m instanceof Matriarch) this.matriarch.show(m, gdt, a, lag);
    else if (m instanceof BoneEmperor) this.emperor.show(m, gdt, a, lag);
    else if (m instanceof FallenEmperor) this.eclipse.show(m, gdt, a, lag, this.brood);
    else if (m instanceof PaleWidow) this.widow.show(m, gdt, a, lag);
    else if (m instanceof EngineGod) this.engine.show(m, gdt, a, lag);
  }
  private breathe(m: Calamity, now: number): void {
    if (m instanceof Matriarch) this.matriarch.breathe(this.brood, m, now);
    else if (m instanceof BoneEmperor) this.emperor.breathe(this.brood, m);
    else if (m instanceof FallenEmperor) this.eclipse.breathe(this.brood, m);
    else if (m instanceof PaleWidow) this.widow.breathe(this.brood, m, now);
    else if (m instanceof EngineGod) this.engine.breathe(this.brood, m, now);
  }
  frame(gdt: number, a: number): void {
    throughLens(this.group, () => this.draw(gdt, a));
  }
  private draw(gdt: number, a: number): void {
    const { brood, eclipse } = this;
    const lag = (1 - a) / SIM_HZ;
    const now = ARENA.time - lag;
    SOLDIER_LIFT.still = stilled();
    for (const b of Object.values(this.bodies)) b.root.visible = false;
    eclipse.hide();
    this.widow.hide();
    brood.begin(now, gdt, ownX(CAM.tx), ownZ(CAM.tz));
    for (const m of HUNTERS) this.show(m, gdt, a, lag);
    hearCalamities(HUNTERS[0], lag);
    this.nest.frame(brood, now);
    if (this.effects) {
      drawOmens(brood, lag);
      for (const m of HUNTERS) this.breathe(m, now);
    }
    brood.group.visible = this.effects;
    brood.end();
  }
}
