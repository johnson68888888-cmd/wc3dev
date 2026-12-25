// All 31 machines of the sky forge in their zones, or one of them by itself on the stage.
import * as T from 'three/webgpu';
import { MAP_LOOK } from '../../data/map-layer.ts';
import { CLOSE, FRONT, SKY, SKY_IDS, type SkyId, type SkyZone, SUPPLY, type Supply } from '../../data/sky-lab.ts';
import { FORGE_SIZE, isUnit } from '../../data/sky-units.ts';
import { camera } from '../../render/render.ts';
import { SiteLabel } from '../../scenario/site-label.ts';
import type { Crew } from '../../sky/fighter-view.ts';
import { Machine } from '../../sky/machine.ts';
import { TOWERS } from '../../sky/roster.ts';
import { poseTower } from '../../sky/tower-gear.ts';
import { Plant } from '../../sky/works.ts';
import { groundY } from '../../world/heights.ts';
import { PLINTH } from './field-fixture.ts';

export class Park {
  readonly group = new T.Group();
  readonly machines = new Map<SkyId, Machine>();
  /** Ours or nobody's: only the colour of the names. */
  held = false;
  private readonly labels = new Map<SkyId, SiteLabel>();

  private readonly crew: Crew;

  constructor(crew: Crew) {
    this.crew = crew;
    for (const id of SKY_IDS) {
      if (isUnit(id)) continue;
      const m = new Machine(id);
      this.machines.set(id, m);
      this.group.add(m.root);
      if (!('landmark' in SKY[id])) continue;
      const label = new SiteLabel(SKY[id].name);
      this.labels.set(id, label);
      this.group.add(label);
    }
    for (const [id, m] of this.machines)
      if (SKY[id].zone === 'hall' || SKY[id].zone === 'power') this.works.set(id, new Plant(m));
    for (let k = 0; k < 3; k++) {
      const w = new Plant(new Machine('P05'));
      this.posts.push(w);
      this.group.add(w.m.root);
    }
    this.row();
  }
  /** What runs on current: halls and plants, and more fence posts. */
  readonly works = new Map<SkyId, Plant>();
  private readonly posts: Plant[] = [];
  /** Those that run now: a zone's, all, or the one on the stage. */
  running(zone: SkyZone | 'all' | '', one: SkyId | '' = ''): Plant[] {
    const on = [...this.works.values()].filter((w) =>
      one ? w.m.id === one : zone === 'all' || SKY[w.m.id].zone === zone,
    );
    const n = one === 'P05' ? 3 : !one && (zone === 'all' || zone === 'power') ? 1 : 0;
    for (const [k, w] of this.posts.entries()) {
      w.m.root.visible = k < n;
      if (one) w.m.place(PLINTH.x, PLINTH.z + [-13, 13, 26][k], Math.PI / 2);
      else {
        const { x, z } = this.machine('P05').root.position;
        w.m.place(x + 9, z + 5, 0);
      }
      if (k < n) on.push(w);
    }
    return on;
  }
  machine(id: SkyId): Machine {
    const m = this.machines.get(id);
    if (!m) throw Error(`No machine ${id}`);
    return m;
  }
  /** Everyone at home, facing the viewer; with a zone, only its own; at war the towers stand in the line. */
  row(zone: SkyZone | 'all' = 'all', war = false): void {
    const places = war ? FRONT : zone === 'all' ? {} : CLOSE;
    for (const [id, m] of this.machines) {
      const [x, z] = places[id] ?? [SKY[id].x, SKY[id].z];
      m.place(x, z, 0);
      m.root.visible = zone === 'all' || SKY[id].zone === zone;
    }
  }
  /** Only `id`, on the stage, facing east. */
  solo(id: SkyId): void {
    for (const [k, m] of this.machines) m.root.visible = k === id;
    if (!isUnit(id)) this.machine(id).place(PLINTH.x, PLINTH.z, Math.PI / 2);
  }
  /** Triangles of the full meshes on show, without shadows and effects. */
  triangles(): number {
    let n = this.crew.triangles();
    for (const m of this.machines.values()) if (m.root.visible) n += m.triangles;
    return n;
  }
  frame(dt: number, supply: Supply): void {
    const { silver, gold } = MAP_LOOK.label;
    const k = Math.min(1, dt * 5);
    for (const w of TOWERS) {
      const m = this.machine(w.id);
      w.supply = supply;
      poseTower(m, w, m.root.rotation.y + Math.PI / 2, dt);
    }
    for (const m of [...this.machines.values(), ...this.posts.map((w) => w.m)])
      m.glow.value += (SUPPLY[supply].glow * (1 + m.charge * 1.8) - m.glow.value) * k;
    for (const [id, label] of this.labels) {
      const { root } = this.machine(id);
      const { x, z } = root.position;
      label.paint(root.visible ? (this.held ? gold : silver) : 0);
      label.anchor(camera, x, groundY(x, z) + SKY[id].top * FORGE_SIZE, z);
    }
  }
}
