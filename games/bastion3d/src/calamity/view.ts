// The calamities' fight on screen, drawn once a frame from the step's records.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { CAM } from '../render/camera.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOLDIER_LIFT } from '../units/lift.ts';
import { ARENA } from './arena.ts';
import { Brood, CLOD, FUME, OFFAL } from './brood.ts';
import { hearCalamities } from './heard.ts';
import { openJaws, sunkBy } from './jaws-show.ts';
import { HUNTERS, type Matriarch } from './matriarch.ts';
import { drawOmens } from './matriarch-show.ts';
import { MatriarchBody } from './matriarch-view.ts';
import { NestView } from './nest-show.ts';
import { airOf } from './prey.ts';

export class CalamityView {
  readonly group = new T.Group();
  readonly brood = new Brood();
  readonly body = new MatriarchBody();
  private readonly nest = new NestView();
  /** Effects may be switched off to measure them. */
  effects = true;

  constructor() {
    this.group.add(this.nest.group, this.brood.group, this.body.root);
    SOLDIER_LIFT.of = (s) => {
      let deep = 0;
      for (const o of openJaws()) deep = Math.max(deep, sunkBy(o, Math.hypot(s.x - o.x, s.z - o.z), ARENA.time));
      return airOf(s, ARENA.time) - deep;
    };
  }
  frame(gdt: number, a: number): void {
    const { brood, body } = this;
    const lag = (1 - a) / SIM_HZ;
    const [m] = HUNTERS;
    if (m) body.show(m, gdt, a, lag);
    else body.root.visible = false;
    brood.begin(ARENA.time - lag, gdt, CAM.tx, CAM.tz);
    hearCalamities(m, lag);
    this.nest.frame(brood, ARENA.time - lag);
    if (this.effects) {
      drawOmens(brood, lag);
      if (m && !m.buried) this.breathing(m, ARENA.time - lag);
    }
    brood.group.visible = this.effects;
    brood.end();
  }
  /** What her body gives off by itself: slaver, steam in a rage, earth that runs off her as she comes up. */
  private breathing(m: Matriarch, now: number): void {
    if (!m.down) this.slaver(now, m.frenzy > 0 ? 9 : 4);
    const shed = m.clip === 'Breach' && m.t < 2.2;
    if (m.frenzy > 0 || shed) this.steam(now, shed);
  }
  private slaver(now: number, wet: number): void {
    const { brood, body } = this;
    const { x, y, z } = body.bone('Pharynx');
    for (let i = 0; i < wet; i++) {
      const u = (now * 0.8 + i / wet) % 1;
      const [ox, oz] = [dice(i, 1) - 0.5, dice(i, 2) - 0.5];
      const drop = y - 1.2 - 8 * u * u;
      if (drop > 0.05) brood.bile.gob(x + ox * 1.6, drop, z + oz * 1.6, 0, -16 * u, 0, 0.13, 0.9 - u * 0.4);
    }
  }
  private steam(now: number, shed: boolean): void {
    const { brood, body } = this;
    for (let k = 1; k < 10; k++) {
      const at = body.bone(`Abdomen_${k}`);
      const u = (now * (shed ? 1.6 : 0.9) + dice(k, 3)) % 1;
      const y0 = at.y + (shed ? 0.4 - 4 * u * u : 1.2 + 2.6 * u);
      if (y0 < 0) continue;
      const side = (dice(k, 5) - 0.5) * 2.4;
      brood.air.dust(
        at.x + side,
        y0,
        at.z - side,
        0.9 + u * 1.7,
        k * 31,
        0.18 + u * 0.75,
        shed ? CLOD : k % 2 ? OFFAL : FUME,
      );
    }
  }
}
