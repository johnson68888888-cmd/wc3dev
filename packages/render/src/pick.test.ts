// groundPicker: the window centre picks the point the camera looks at; rays parallel to the plane miss.
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { groundPicker } from './pick.ts';

beforeEach(() => {
  Object.assign(globalThis, { innerWidth: 800, innerHeight: 600 });
});
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'innerWidth');
  Reflect.deleteProperty(globalThis, 'innerHeight');
});

const cam = (y: number, look: THREE.Vector3): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera(50, 800 / 600, 0.1, 100);
  c.position.set(0, y, 10);
  c.lookAt(look);
  c.updateMatrixWorld();
  return c;
};

it('picks the looked-at point at the window centre, on a raised plane too', () => {
  const out = new THREE.Vector3();
  const p = groundPicker(cam(10, new THREE.Vector3(3, 0, -2)))(400, 300, out);
  expect(p).toBe(out);
  expect(out.x).toBeCloseTo(3);
  expect(out.z).toBeCloseTo(-2);
  const raised = groundPicker(cam(10, new THREE.Vector3(0, 2, 0)), 2)(400, 300, out);
  expect(raised?.y).toBeCloseTo(2);
  expect(out.z).toBeCloseTo(0);
});

it('returns null when the ray does not reach the plane', () => {
  const up = groundPicker(cam(5, new THREE.Vector3(0, 10, 0)));
  expect(up(400, 300, new THREE.Vector3())).toBeNull();
});
