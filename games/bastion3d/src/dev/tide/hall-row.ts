// The five landmarks side by side on the lab's beach, under their names, and what can be tried on them.
import * as T from 'three/webgpu';
import { MAP_LOOK } from '../../data/map-layer.ts';
import { HALLS } from '../../data/tide-lab.ts';
import { camera } from '../../render/render.ts';
import { SiteLabel } from '../../scenario/site-label.ts';
import type { Hall, HallKit } from '../../tide/halls.ts';
import type { Spray } from '../../tide/spray.ts';
import { groundY } from '../../world/heights.ts';

export class HallRow {
  readonly group = new T.Group();
  /** Ours or nobody's: only the colour of the names. */
  held = false;
  named = true;
  private readonly list: { hall: Hall; label: SiteLabel }[];

  constructor(kit: HallKit) {
    this.list = HALLS.map(({ id, name, x, z, top }) => {
      const hall = kit.hall(id);
      hall.place(x, z, top);
      const label = new SiteLabel(name);
      this.group.add(hall.group, label);
      return { hall, label };
    });
  }
  private toggle(id: string, part: 'opened' | 'stirred'): void {
    for (const { hall } of this.list) if (hall.id === id) hall[part] = hall[part] < 0 ? 0 : -1;
  }
  /** Turns the vault's front lock; its name goes once it stands open. */
  open(): void {
    this.toggle('B4', 'opened');
  }
  /** Wakes the stele from its foot up, or lets it sleep. */
  stir(): void {
    this.toggle('B5', 'stirred');
  }
  frame(dt: number, spray: Spray): void {
    const { silver, gold } = MAP_LOOK.label;
    for (const { hall: h, label } of this.list) {
      const gone = h.id === 'B4' && h.opened > 3.1;
      label.paint(this.named && !gone ? (this.held ? gold : silver) : 0);
      label.anchor(camera, h.x, groundY(h.x, h.z) + h.top, h.z);
      h.frame(dt, spray);
    }
  }
}
