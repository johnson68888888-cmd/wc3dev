import type { Object3D } from 'three/webgpu';

export declare const hasAir: (key: string) => boolean;
/** Draws what lives about neutral house `key`, whose frame is `root`, between begin and end of the works. */
export declare function houseAir(root: Object3D, key: string, seconds: number, strength: number): void;
