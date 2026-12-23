// The forge's fighting on screen, drawn once a frame from the step's records.
import * as T from 'three/webgpu';
import { CAM } from '../render/camera.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { drawFighters } from './fighter-show.ts';
import { Crew } from './fighter-view.ts';
import { FlightView } from './flight-view.ts';
import { hearWar } from './heard.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import { Dome } from './shield.ts';
import { type Sees, SHOW_REACH } from './sight.ts';
import { Tempest } from './storm.ts';
import { drawTower } from './tower-show.ts';
import { WAR } from './war.ts';
import { drawWar } from './war-show.ts';
import type { Plant } from './works.ts';
import { drawWork } from './works-show.ts';
import { links, YARD } from './yard.ts';
import { drawFence, drawStones, type FenceLine } from './yard-show.ts';

export class ForgeView {
  readonly group = new T.Group();
  readonly storm = new Tempest();
  /** Effects may be switched off to measure them; what flies stays. */
  effects = true;
  sees: Sees = () => true;
  /** Halls and plants in the picture. */
  stage = (_dt: number): readonly Plant[] => {
    for (const w of YARD.works) Object.assign(w, { supply: YARD.supply, shield: !!YARD.dome?.up });
    return YARD.works;
  };
  fence = (): readonly FenceLine[] =>
    links().map(([a, b]) => [a.m.root.position, b.m.root.position, Math.min(1, a.power, b.power)]);
  readonly dome = new Dome();
  readonly crew = new Crew();
  private readonly flight = new FlightView();

  constructor() {
    this.group.add(this.storm.group, this.flight.group, this.dome.mesh, this.crew.group);
  }
  /** Something of the war is in the picture. */
  private busy(): boolean {
    const { notes, shots } = WAR;
    return (
      FIGHTERS.some((f) => this.sees(f.x, f.z, 12)) ||
      TOWERS.some((w) => this.sees(w.x, w.z, 9)) ||
      notes.some((n) => this.sees(n.x, n.z, SHOW_REACH)) ||
      shots.some((p) => this.sees(p.x, p.z, 8))
    );
  }
  frame(gdt: number, a: number): void {
    const { storm, sees } = this;
    const lag = (1 - a) / SIM_HZ;
    const works = this.stage(gdt);
    hearWar(lag, sees);
    const busy = works.length > 0 || this.busy();
    if (!busy && !this.group.visible) return;
    this.group.visible = busy;
    for (const w of TOWERS) w.shown = w.t < 0 ? -1 : Math.max(0, w.t - lag);
    for (const w of works) w.frame(gdt);
    this.crew.frame(gdt, a, lag, sees);
    this.dome.show();
    storm.begin(WAR.time - lag, gdt, CAM.tx, CAM.tz);
    if (this.effects) {
      for (const w of TOWERS) if (sees(w.x, w.z, 9)) drawTower(storm, w);
      drawFighters(storm, this.crew);
      drawWar(storm, lag, sees);
      for (const w of works) drawWork(storm, w);
      drawFence(storm, this.fence());
      drawStones(storm, lag);
    }
    this.flight.draw(storm, lag, sees);
    storm.group.visible = this.effects;
    storm.end();
  }
}
