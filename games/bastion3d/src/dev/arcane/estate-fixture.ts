// The halls, towers and wares of the court on its lab page: where each stands, what shows, their names.
import { lerp, lerpAngle } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { HALL_SHOWS } from '../../arcane/hall-show.ts';
import type { Loom } from '../../arcane/loom.ts';
import { CourtPiece } from '../../arcane/piece.ts';
import { SPIRES } from '../../arcane/spires.ts';
import { bow } from '../../arcane/turret.ts';
import { isMage } from '../../data/arcane.ts';
import { ARCANE, ARCANE_IDS, type ArcaneId, type ArcaneZone, isSpire, SPIRE } from '../../data/arcane-lab.ts';
import { MAP_LOOK } from '../../data/map-layer.ts';
import { camera } from '../../render/render.ts';
import { SiteLabel } from '../../scenario/site-label.ts';
import { PLINTH } from '../sky/field-fixture.ts';

/** Seconds a hall works at full power after it has been woken. */
const WAKE = 7;
export class Estate {
  readonly group = new T.Group();
  /** Ours or nobody's: only the colour of the names. */
  held = false;
  private readonly pieces = new Map<ArcaneId, CourtPiece>();
  private readonly labels = new Map<ArcaneId, SiteLabel>();
  private readonly shown = new Set<ArcaneId>();
  private time = 0;
  private woken = -99;

  constructor() {
    for (const id of ARCANE_IDS) {
      if (isMage(id)) continue;
      const p = new CourtPiece(id);
      this.pieces.set(id, p);
      this.group.add(p.root);
      if (!('landmark' in ARCANE[id])) continue;
      const label = new SiteLabel(ARCANE[id].name);
      this.labels.set(id, label);
      this.group.add(label);
    }
  }
  wake(): void {
    this.woken = this.time;
  }
  row(zone: ArcaneZone | 'all' | ''): void {
    this.shown.clear();
    for (const [id, p] of this.pieces) {
      p.place(ARCANE[id].x, ARCANE[id].z, 0);
      if (zone === 'all' || ARCANE[id].zone === zone) this.shown.add(id);
    }
  }
  solo(id: ArcaneId): void {
    this.row('');
    if (isMage(id)) return;
    this.shown.add(id);
    this.pieces.get(id)?.place(PLINTH.x, PLINTH.z, Math.PI / 2);
  }
  triangles(): number {
    let n = 0;
    for (const p of this.pieces.values()) if (p.root.visible) n += p.triangles;
    return n;
  }
  frame(dt: number, a: number): void {
    this.time += dt;
    const { silver, gold } = MAP_LOOK.label;
    this.stand(a);
    for (const p of this.pieces.values()) if (p.root.visible) p.drift(this.time);
    for (const [id, label] of this.labels) {
      const { visible, position: q } = (this.pieces.get(id) as CourtPiece).root;
      label.paint(visible ? (this.held ? gold : silver) : 0);
      label.anchor(camera, q.x, q.y + ARCANE[id].top, q.z);
    }
  }
  /** The halls on show and the towers of the round, as bright as they work. */
  private stand(a: number): void {
    const work = this.working();
    for (const [id, p] of this.pieces) {
      p.root.visible = this.shown.has(id) && !(isSpire(id) && SPIRES.length);
      if (id.startsWith('B')) p.power.value = 0.6 + work;
    }
    for (const s of SPIRES) {
      const p = this.pieces.get(s.id);
      if (!p) continue;
      p.root.visible = true;
      p.place(s.x, s.z, s.front);
      const { windup } = SPIRE[s.id];
      p.power.value = 0.6 + (s.t >= 0 && s.t < windup ? 2 * (s.t / windup) : 0) + s.charge;
      if (s.id !== 'T05' || !p.loose) continue;
      p.loose.rotation.y = lerpAngle(s.pyaw, s.yaw, a) - s.front;
      bow.value = lerp(s.pdip, s.dip, a);
    }
  }
  private working(): number {
    const u = this.time - this.woken;
    return u < WAKE ? Math.min(1, u / 0.6, (WAKE - u) / 2) : 0;
  }
  /** The halls' own light, in the court's pools. */
  draw(l: Loom): void {
    for (const [id, show] of Object.entries(HALL_SHOWS) as [ArcaneId, NonNullable<(typeof HALL_SHOWS)['B01']>][]) {
      const { root } = this.pieces.get(id) as CourtPiece;
      if (!root.visible) continue;
      const { x, y, z } = root.position;
      const [s, c] = [Math.sin(root.rotation.y), Math.cos(root.rotation.y)];
      show(l, { at: (r, up, f) => [x + r * c + f * s, y + up, z - r * s + f * c], work: this.working() });
    }
  }
}
