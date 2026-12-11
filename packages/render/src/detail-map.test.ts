// Vitest: detail textures repeat as raw data (no colour space) and triplanar sampling builds a vec4 node.
import { normalGeometry, positionGeometry } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { expect, it } from 'vitest';
import { imageTexture, triplanar } from './detail-map.ts';

it('makes a repeating raw-data texture waiting for its image', () => {
  const t = imageTexture();
  expect(t.wrapS).toBe(THREE.RepeatWrapping);
  expect(t.wrapT).toBe(THREE.RepeatWrapping);
  expect(t.colorSpace).toBe(THREE.NoColorSpace);
  expect(t.image).toBeFalsy();
});

it('samples three projections into one node', () => {
  const n = triplanar(imageTexture(), positionGeometry, normalGeometry, 3);
  expect(n.isNode).toBe(true);
});
