// The calamities' fight on screen, drawn once a frame from the step's records.
import * as T from 'three/webgpu';
import type { CalamityId } from '../data/calamity.ts';
import { CAM } from '../render/camera.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOLDIER_LIFT } from '../units/lift.ts';
import { ARENA } from './arena.ts';
import { Brood } from './brood.ts';
import { HUNTERS } from './calamity.ts';
import type { CalamityBody } from './calamity-body.ts';
import { BoneEmperor } from './emperor.ts';
import { EmperorBody } from './emperor-view.ts';
import { hearCalamities } from './heard.ts';
import { openJaws, sunkBy } from './jaws-show.ts';
import { Matriarch } from './matriarch.ts';
import { MatriarchBody } from './matriarch-view.ts';
import { NestView } from './nest-show.ts';
import { drawOmens } from './omen-show.ts';
import { airOf } from './prey.ts';
import { slabLift } from './uproot-show.ts';

export class CalamityView {
  readonly group = new T.Group();
  readonly brood = new Brood();
  private readonly matriarch = new MatriarchBody();
  private readonly emperor = new EmperorBody();
  readonly bodies: Readonly<Record<CalamityId, CalamityBody>> = {
    M33: this.matriarch.body,
    K24: this.emperor.body,
  };
  private readonly nest = new NestView();
  /** Effects may be switched off to measure them. */
  effects = true;

  constructor() {
    this.group.add(this.nest.group, this.brood.group);
    for (const b of Object.values(this.bodies)) this.group.add(b.root);
    SOLDIER_LIFT.of = (s) => {
      let deep = 0;
      for (const o of openJaws()) deep = Math.max(deep, sunkBy(o, Math.hypot(s.x - o.x, s.z - o.z), ARENA.time));
      return Math.max(airOf(s, ARENA.time), slabLift(s.x, s.z, ARENA.time)) - deep;
    };
  }
  frame(gdt: number, a: number): void {
    const { brood, matriarch, emperor } = this;
    const lag = (1 - a) / SIM_HZ;
    const now = ARENA.time - lag;
    for (const b of Object.values(this.bodies)) b.root.visible = false;
    brood.begin(now, gdt, CAM.tx, CAM.tz);
    for (const m of HUNTERS) {
      if (m instanceof Matriarch) matriarch.show(m, gdt, a, lag);
      else if (m instanceof BoneEmperor) emperor.show(m, gdt, a, lag);
    }
    hearCalamities(HUNTERS[0], lag);
    this.nest.frame(brood, now);
    if (this.effects) {
      drawOmens(brood, lag);
      for (const m of HUNTERS) {
        if (m instanceof Matriarch) matriarch.breathe(brood, m, now);
        else if (m instanceof BoneEmperor) emperor.breathe(brood, m);
      }
    }
    brood.group.visible = this.effects;
    brood.end();
  }
}
