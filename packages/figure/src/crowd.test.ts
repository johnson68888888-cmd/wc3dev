// Crowd: per-frame fill, capacity, visibility, and a shadow proxy that shares the instance data.
import { SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Crowd } from './crowd.ts';

const geo = (): THREE.BufferGeometry => new THREE.BoxGeometry();
const mat = new THREE.MeshBasicNodeMaterial();
const push = (c: Crowd, x: number): void => {
  c.next.x = x;
  c.add();
};

describe('Crowd', () => {
  it('draws the members added this frame, up to max, hidden when empty', () => {
    const c = new Crowd(geo(), mat, 2);
    expect(c.mesh.visible).toBe(false);
    c.begin();
    for (const x of [1, 2, 3]) push(c, x);
    c.end();
    expect([c.n, c.geo.instanceCount, c.mesh.visible, c.mesh.castShadow]).toEqual([2, 2, true, true]);
    expect(c.geo.getAttribute('aXf').getX(1)).toBe(2);
    expect(c.geo.getAttribute('aTint').getW(1)).toBe(1); // scale
    expect(c.geo.getAttribute('aBlend').getX(1)).toBe(0);
    c.begin();
    c.end();
    expect(c.mesh.visible).toBe(false);
  });

  it('casts through a shadow-layer proxy sharing the instance attributes', () => {
    const c = new Crowd(geo(), mat, 4, { shadow: geo() });
    const proxy = c.group.children.find((o) => o !== c.mesh) as THREE.Mesh;
    expect(c.mesh.castShadow).toBe(false);
    expect(proxy.layers.mask).toBe(1 << SHADOW_LAYER);
    expect(proxy.geometry.getAttribute('aAnim')).toBe(c.geo.getAttribute('aAnim'));
    c.begin();
    push(c, 0);
    c.end();
    expect((proxy.geometry as THREE.InstancedBufferGeometry).instanceCount).toBe(1);
  });
});
