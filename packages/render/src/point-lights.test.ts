// LoopedLighting: only lit point lights in view reach the shader, and a changed set of them keeps the cache key.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { LoopedLighting, packLights } from './point-lights.ts';

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 0, 10);
camera.updateMatrixWorld();

function light(x: number, intensity: number, range = 5): THREE.PointLight {
  const L = new THREE.PointLight(0xffffff, intensity, range, 1.5);
  L.position.set(x, 0, 0);
  L.updateMatrixWorld();
  return L;
}
const rows = (n: number): THREE.Vector4[] => Array.from({ length: n }, () => new THREE.Vector4());

describe('packLights', () => {
  it('packs the lit lights whose range touches the view, in view space', () => {
    const spheres = rows(4);
    const colors = rows(4);
    const n = packLights([light(0, 0), light(1, 3), light(500, 3), light(0, 2, 0)], camera, spheres, colors);
    expect(n).toBe(1);
    expect(spheres[0].toArray()).toEqual([1, 0, -10, 5]);
    expect(colors[0].toArray()).toEqual([3, 3, 3, 1.5]);
  });

  it('keeps a light outside the view whose range reaches into it', () => {
    expect(packLights([light(8, 1, 1), light(8, 1, 12)], camera, rows(4), rows(4))).toBe(1);
  });

  it('stops when the rows are full', () => {
    expect(packLights([light(0, 1), light(0, 1), light(0, 1)], camera, rows(2), rows(2))).toBe(2);
  });
});

describe('LoopedLighting', () => {
  const sun = new THREE.DirectionalLight();
  const keyOf = (node: THREE.LightsNode, lights: THREE.Light[]): number => node.setLights(lights).getCacheKey(true);

  it('keeps the shader key when point lights come and go, not when another light does', () => {
    const node = new LoopedLighting().createNode();
    const key = keyOf(node, [sun, light(0, 1)]);
    expect(keyOf(node, [sun])).toBe(key);
    expect(keyOf(node, [light(1, 1), sun, light(2, 0)])).toBe(key);
    expect(keyOf(node, [light(0, 1)])).not.toBe(key);
  });
});
