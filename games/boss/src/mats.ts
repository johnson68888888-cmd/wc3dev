// Materials: the boss set from @wc3dev/brute plus procedural rock, bark, wood, stone, iron and glowing coal.
import { bruteMats } from '@wc3dev/brute';
import { type SurfOpts, surfMat } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { GU } from './uniforms.ts';

const S = (o: SurfOpts): THREE.MeshPhysicalNodeMaterial => surfMat(o, GU);

export const M = {
  ...bruteMats(GU),
  iron: S({
    a: [0.3, 0.29, 0.28],
    b: [0.18, 0.17, 0.16],
    c: [0.26, 0.09, 0.03],
    d: [0.03, 0.015, 0.01],
    ns: 5.0,
    bump: 0.008,
    rough: 0.32,
    metal: 1.0,
    kind: 'metal',
    cmix: 0,
    side: THREE.DoubleSide,
  }),
  rock: S({
    a: [0.11, 0.11, 0.1],
    b: [0.07, 0.07, 0.068],
    c: [0.05, 0.07, 0.03],
    d: [0.015, 0.015, 0.012],
    ns: 1.2,
    bump: 0.025,
    rough: 0.85,
    cmix: 0.7,
    kind: 'cracks',
  }),
  bark: S({
    a: [0.05, 0.04, 0.032],
    b: [0.03, 0.025, 0.02],
    c: [0.08, 0.075, 0.065],
    d: [0.006, 0.005, 0.004],
    ns: 3.5,
    bump: 0.02,
    rough: 0.9,
    cmix: 0.5,
    kind: 'cracks',
  }),
  wood: S({
    a: [0.13, 0.08, 0.04],
    b: [0.08, 0.05, 0.026],
    c: [0.16, 0.13, 0.09],
    d: [0.02, 0.012, 0.006],
    ns: 4,
    bump: 0.01,
    rough: 0.8,
    cmix: 0.4,
    kind: 'cracks',
  }),
  stone: S({
    a: [0.14, 0.14, 0.135],
    b: [0.09, 0.09, 0.088],
    c: [0.06, 0.08, 0.035],
    d: [0.02, 0.02, 0.018],
    ns: 2,
    bump: 0.02,
    rough: 0.9,
    cmix: 0.6,
    kind: 'cracks',
  }),
  coal: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(3.0, 0.8, 0.12) }),
} as const;
