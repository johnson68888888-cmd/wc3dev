// The forge's fighting on screen, drawn once a frame from the step's records.
import * as T from 'three/webgpu';
import { CAM } from '../render/camera.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { drawFighters } from './fighter-show.ts';
import { Crew } from './fighter-view.ts';
import { FlightView } from './flight-view.ts';
import { hearWar } from './heard.ts';
import { TOWERS } from './roster.ts';
import { Dome } from './shield.ts';
import { Tempest } from './storm.ts';
import { drawTower } from './tower-show.ts';
import { WAR } from './war.ts';
import { drawWar } from './war-show.ts';
import { drawWork } from './works-show.ts';
import { YARD } from './yard.ts';
import { drawFence, drawStones } from './yard-show.ts';

export class ForgeView {
  readonly group = new T.Group();
  readonly storm = new Tempest();
  /** Effects may be switched off to measure them; what flies stays. */
  effects = true;
  readonly dome = new Dome();
  readonly crew = new Crew();
  private readonly flight = new FlightView();

  constructor() {
    this.group.add(this.storm.group, this.flight.group, this.dome.mesh, this.crew.group);
  }
  frame(gdt: number, a: number): void {
    const { storm } = this;
    const lag = (1 - a) / SIM_HZ;
    for (const w of TOWERS) w.shown = w.t < 0 ? -1 : Math.max(0, w.t - lag);
    for (const w of YARD.works) w.frame(gdt, YARD.supply);
    this.crew.frame(gdt, a, lag);
    this.dome.show();
    storm.begin(WAR.time - lag, gdt, CAM.tx, CAM.tz);
    hearWar(lag);
    if (this.effects) {
      for (const w of TOWERS) drawTower(storm, w);
      drawFighters(storm, this.crew);
      drawWar(storm, lag);
      for (const w of YARD.works) drawWork(storm, w);
      drawFence(storm);
      drawStones(storm, lag);
    }
    this.flight.draw(storm, lag);
    storm.group.visible = this.effects;
    storm.end();
  }
}
