// The stage shares the cached models; its frame, its sleeper and its loose pieces belong to one work order.
import type { AnimationClip, BufferAttribute, Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import type { hostBody } from './body.ts';

/** The pose one body leaves to the next: local turns of its bones, and where its first bone is in the world. */
export interface Carried {
  turns: Quaternion[];
  at: Vector3;
  /** Where its weapon is in the world. */
  held?: Matrix4;
}
export interface Stage {
  /** `age` s since the order began, `share` of it done, `wake` s into the waking clip, `exit` s since release, `gone` s since cancelled. */
  step(now: { t: number; age: number; share: number; wake: number; exit: number; gone: number }): void;
  /** Takes the performer off the stage. */
  hand(): Carried;
  where(): Vector3;
  dispose(): void;
  /** Length of the entrance, and when the last of the ruin is gone. */
  seconds: number;
  end: number;
}
declare const ritual: {
  prepare(root: Object3D, id: string, low: BufferAttribute): void;
  mount(set: {
    temple: Object3D;
    id: string;
    height: number;
    relic: Object3D | undefined;
    body: NonNullable<ReturnType<typeof hostBody>>;
    clips: AnimationClip[];
    place: { x: number; z: number };
    facing: number;
  }): Stage;
};
export default ritual;
