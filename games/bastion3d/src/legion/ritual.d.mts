// The split chamber shares the cached mesh; only its parent and the occupant belong to a job.
import type { BufferAttribute, Object3D } from 'three/webgpu';
import type { hostBody } from './body.ts';

declare const ritual: {
  prepare(root: Object3D, id: string, low: BufferAttribute): void;
  mount(
    temple: Object3D,
    id: string,
    source: Object3D,
    body: ReturnType<typeof hostBody>,
  ): {
    step(time: number, progress: number, age: number): void;
    dispose(): void;
  };
};
export default ritual;
