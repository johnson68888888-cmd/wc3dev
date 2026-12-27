// One set of rigid parts per model, retaining per-building motion, lights, recoil, damage and construction.
import { PartBatch } from '@wc3dev/render';
import type { Group, Object3D } from 'three/webgpu';
import { coarseIndex } from '../caldera/canyon-lod.ts';
import { distantWorks } from '../data/building-study.ts';
import { CAM } from './camera-state.ts';
import { detail, scene } from './render.ts';

export class Mechanisms<K> {
  private readonly batches = new Map<K, PartBatch>();
  private far = false;

  prepare(key: K, root: Object3D, low = coarseIndex): Group {
    const batch = new PartBatch(root, low);
    this.batches.set(key, batch);
    scene.add(batch.group);
    return batch.group;
  }

  pose(key: K, root: Object3D, glow: number): void {
    this.batches.get(key)?.put(root, glow);
  }

  finish(): void {
    if (!this.batches.size) return;
    this.far = distantWorks(CAM.dist, detail.lod, this.far);
    for (const batch of this.batches.values()) batch.end(this.far);
  }
}
