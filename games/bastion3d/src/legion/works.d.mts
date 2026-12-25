import type { Mesh, Object3D } from 'three/webgpu';

interface WorksView {
  step(dt: number, producing: boolean): void;
  dispose(): void;
}
declare const works: {
  includes(id: string): boolean;
  prepare(mesh: Mesh, id: string, low: Uint32Array): void;
  mount(root: Object3D, id: string): WorksView;
  factory(root: Object3D, id: string, elapsed: number, progress: number): void;
  idle(root: Object3D, id: string, seconds: number): void;
  begin(seconds: number): void;
  end(): void;
};
export default works;
