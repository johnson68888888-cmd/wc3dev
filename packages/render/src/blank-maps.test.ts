// Blank maps change nothing one can see: painted corners, the back of a surface and the white tints.
import {
  BufferAttribute,
  BufferGeometry,
  type DataTexture,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
} from 'three/webgpu';
import { expect, test } from 'vitest';
import { blankMaps, WHITE, whiteCopies } from './blank-maps.ts';

function part(colors?: number[], side?: typeof DoubleSide): Mesh<BufferGeometry, MeshStandardMaterial> {
  const geo = new BufferGeometry().setIndex([0, 1, 2, 2, 1, 3]);
  geo.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  if (colors) geo.setAttribute('color', new BufferAttribute(new Uint8Array(colors), 3, true));
  return new Mesh(geo, new MeshStandardMaterial({ vertexColors: !!colors, ...(side && { side }) }));
}

test('a plain part gets every map a textured one has', () => {
  const p = part();
  blankMaps(p);
  const { map, normalMap, roughnessMap, metalnessMap, emissiveMap } = p.material;
  expect([map, emissiveMap]).toEqual([WHITE, WHITE]);
  expect(normalMap && roughnessMap && metalnessMap).toBeTruthy();
  expect(p.geometry.getAttribute('uv').count).toBe(4);
});

test('corner colours move into a texture, each corner on its own texel', () => {
  const p = part([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]);
  blankMaps(p);
  const { data, width } = (p.material.map as DataTexture).image as { data: Uint8Array; width: number };
  const height = data.length / width / 4;
  const uv = p.geometry.getAttribute('uv');
  const seen = Array.from({ length: 6 }, (_, i) => {
    const at = (Math.floor(uv.getY(i) * height) * width + Math.floor(uv.getX(i) * width)) * 4;
    return [...data.subarray(at, at + 3)].join();
  });
  expect(seen).toEqual(['255,0,0', '0,255,0', '0,0,255', '0,0,255', '0,255,0', '255,255,255']);
  expect([p.material.vertexColors, p.geometry.hasAttribute('color')]).toEqual([false, false]);
});

test('a two-sided part becomes one-sided with a back that faces the other way', () => {
  const p = part(undefined, DoubleSide);
  blankMaps(p);
  const [pos, normal] = [p.geometry.getAttribute('position'), p.geometry.getAttribute('normal')];
  const corners = (first: number) => [0, 1, 2].map((k) => `${pos.getX(first + k)},${pos.getY(first + k)}`);
  expect(pos.count).toBe(12);
  for (const t of [0, 3]) expect(corners(t + 6)).toEqual(corners(t).reverse());
  expect([normal.getZ(0), normal.getZ(6)]).toEqual([1, -1]);
});

test('white copies keep their material colour', () => {
  const mesh = whiteCopies(new InstancedMesh(part().geometry, new MeshStandardMaterial(), 3));
  expect([...(mesh.instanceColor?.array ?? [])]).toEqual(Array(9).fill(1));
});
