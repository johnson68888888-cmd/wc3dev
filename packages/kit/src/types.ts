// Shared kit types: material references and the palette they resolve against.
import type * as THREE from 'three/webgpu';

/** A palette key or a material. */
export type MatRef = string | THREE.Material;
/** An optional part: null / false leaves it out. */
export type OptMat = MatRef | null | false;
export type Palette = Readonly<Record<string, THREE.Material>>;
