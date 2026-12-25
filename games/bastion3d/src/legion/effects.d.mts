// Animation mixer boundary for the authored effects.
import type { AnimationClip, Material, Mesh, MeshStandardMaterial, Object3D } from 'three/webgpu';
import type { Aftermath, Strike, Technique } from '../data/legion.ts';
import type { Carried } from './ritual.d.mts';
export interface HostPose {
  id: string;
  height: number;
  x: number;
  z: number;
  turn: number;
  drop: number;
  shotDistance?: number;
  /** The pose it takes over from the stage, and how much of it is left (1 to 0). */
  from?: Carried;
  carry?: number;
  /** Share of its health gone. */
  wound?: number;
}
/** A skill with its own drawing, and what earlier ones left on the field (`now` in game seconds). */
export interface HostAct {
  cast?: Technique;
  time: number;
  reach: number;
  leap?: [number, number];
  after: readonly Aftermath[];
  now: number;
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
      front: { events: readonly Strike[]; casts: Technique[] };
    },
    act?: HostAct,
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
