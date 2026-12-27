// Shared mesh preparation and the lifetime of one visible horde fortification.
import type { Object3D } from 'three/webgpu';
import type { DetailLevels } from '../buildings/building-lod.ts';
import type { Building } from '../buildings/buildings.ts';

declare const forts: {
  includes(id: string): boolean;
  prepare(root: Object3D, id: string, lod: DetailLevels): void;
  mount(root: Object3D, id: string): { step(b: Building, t: number, dt: number): void; submit(): void };
  finish(): void;
};
export default forts;
