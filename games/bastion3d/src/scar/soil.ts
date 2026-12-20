// Ground a boss has broken: cracked, sunken earth with liquid or cold light in its seams, fixed to world cells. Each
// kind keeps its own field and dries at its own pace. Warnings crack the same earth open inside their exact outline.

import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import type { SoilDef } from '../data/scars.ts';
import { fieldMap, groundSheet } from '../fx/ground-sheet.ts';
import { HeatField } from '../fx/heat-field.ts';
import { soilInk, Zone } from './soil-ink.ts';

/** Metres the sheet covers, and how far from its middle a mark may reach. */
const SPAN = 38;
const EDGE = SPAN / 2 - 0.6;
const TICK = 1 / 30;
const clamp = T.MathUtils.clamp;

export class Soil {
  readonly mesh: T.Mesh;
  private readonly field: HeatField;
  private readonly map: T.DataTexture;
  private readonly burst = uniform(0);
  private readonly corner = uniform(new T.Vector2());
  private readonly middle = new T.Vector2();
  private readonly zones = [new Zone(), new Zone(), new Zone()];
  /** Warnings given this frame, and seconds since the ground last cooled. */
  private told = 0;
  private lit = 0;
  private wait = 0;

  constructor(def: SoilDef, time: T.Node<'float'>) {
    this.field = new HeatField(def.fade);
    this.map = fieldMap(this.field);
    this.mesh = groundSheet(SPAN, this.corner, soilInk(def, this.map, this.zones, time, this.burst));
    this.mesh.visible = false;
  }

  /** Slides the sheet only as far as it must to cover `reach` metres round (x, z). */
  private cover(x: number, z: number, reach: number): void {
    const { middle, field } = this;
    const room = Math.max(0, EDGE - reach);
    if (!field.alive && this.told === 0) middle.set(Math.round(x), Math.round(z));
    else {
      middle.x = Math.round(clamp(middle.x, x - room, x + room));
      middle.y = Math.round(clamp(middle.y, z - room, z + room));
    }
    if (this.corner.value.equals(middle)) return;
    this.corner.value.copy(middle);
    field.centre(middle.x, middle.y);
  }

  /** Breaks the ground between radii `r0` and `r1`; `glow` and `wet` 0..1, `gain` the share it gets now. */
  mark(x: number, z: number, r0: number, r1: number, glow: number, wet: number, gain = 0.8): void {
    this.cover(x, z, r1);
    this.field.ring(x, z, r0, r1, glow, wet, gain);
    this.field.alive = true;
  }

  /** Light bursting from the freshest cracks this frame, 0..1. */
  flare(k: number): void {
    this.lit = Math.max(this.lit, k);
  }

  /** This frame's warning. `half` 0 is a disc or, with `inner`, a ring; else a strip `reach` wide to each side. */
  warn(x: number, z: number, reach: number, ready: number, inner = 0, half = 0, yaw = 0): void {
    if (this.told >= this.zones.length) return;
    this.cover(x, z, Math.max(reach, half));
    const zone = this.zones[this.told++];
    zone.box.value.set(x, z, reach, half);
    zone.turn.value.set(Math.cos(yaw), Math.sin(yaw));
    zone.state.value.set(inner, clamp(ready, 0, 1), clamp(ready * 7, 0, 1));
  }

  /** Once a frame, after the frame's marks and warnings. */
  flush(dt: number): void {
    const { field, zones } = this;
    for (let i = this.told; i < zones.length; i++) zones[i].state.value.z = 0;
    this.burst.value = this.lit;
    this.lit = 0;
    this.wait = field.alive ? this.wait + dt : 0;
    if (this.wait >= TICK) {
      field.cool(this.wait);
      this.map.needsUpdate = true;
      this.wait = 0;
    }
    this.mesh.visible = field.alive || this.told > 0;
    this.told = 0;
  }

  clear(): void {
    this.field.clear();
    this.map.needsUpdate = true;
    this.told = 0;
    this.mesh.visible = false;
  }
}
