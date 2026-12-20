// A fixed damage boundary under moving lava and flame. One clock drives both and the radial eruption.
import { TAU } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { FLAME_AURA } from '../data/caldera.ts';
import { FurnaceInk } from './caldera-ink.ts';

function ring(ink: FurnaceInk, violent: boolean) {
  const geo = new T.CylinderGeometry(violent ? 1.08 : 0.925, 1, 1, 128, 1, true).translate(0, 0.5, 0);
  const mesh = ink.surface(geo, violent ? 'crest' : 'flame');
  mesh.renderOrder = 4;
  return mesh;
}

export class CalderaAura {
  readonly root = new T.Group();
  readonly ink = new FurnaceInk();
  readonly crest = ring(this.ink, true);
  private readonly flames = ring(this.ink, false);
  private readonly seal = this.ink.surface(new T.PlaneGeometry(), 'seal');
  private radius = 1;

  constructor() {
    this.seal.rotation.x = -Math.PI / 2;
    this.seal.position.y = 0.006;
    this.seal.renderOrder = 1;
    this.root.add(this.seal, this.flames);
  }
  fit(scale: number): void {
    this.radius = FLAME_AURA.radius / scale;
    this.seal.scale.setScalar(2.32 * this.radius);
  }
  update(t: number, emphasis: number): void {
    this.ink.time.value = t;
    this.ink.heat.value = emphasis * (0.84 + 0.16 * Math.cos((TAU * t) / FLAME_AURA.interval));
    this.flames.scale.set(this.radius, 0.174 * emphasis, this.radius);
  }
}
