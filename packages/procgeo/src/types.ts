// Shared parameter types for procedural geometry.
import type * as THREE from 'three/webgpu';

export type Vec3 = readonly [number, number, number];
export type Rgb = readonly [number, number, number];
/** Uniform scale or per-axis scale. */
export type Scale = number | Vec3;
export type Mat = THREE.Material | THREE.Material[];
