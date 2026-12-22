// Animation mixer boundary for the authored effects.
import type { AnimationClip, Material, Mesh, MeshStandardMaterial, Object3D } from 'three/webgpu';
import type { Strike, Technique } from '../data/legion.ts';
export interface HostPose {
  id: string;
  height: number;
  x: number;
  z: number;
  turn: number;
  drop: number;
  shotDistance?: number;
  birth?: number;
}
interface HostRig {
  root: Object3D;
  id: string;
  dur: number[];
  weapon: Mesh | null;
  sample(
    index: number,
    t: number,
    drill?: {
      cast: Technique;
      time: number;
      states: { x: number; z: number; hp: number; y: number; height: number }[];
      front: { events: Strike[]; casts: Technique[] };
    },
  ): void;
}
declare const effects: {
  beginHostFrame(list: HostRig[], seconds: number, x: number, z: number): void;
  endHostFrame(): void;
  castPhase(cast: Technique, time: number): number;
  surface(id: string, base: MeshStandardMaterial): Material;
  createHostRig(a: HostPose, data: { scene: Object3D; animations: AnimationClip[] }): HostRig;
};
export default effects;
