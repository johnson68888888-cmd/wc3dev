// release: every object of the subtree gets one dispose event; shared geometry / material are not disposed.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three/webgpu';
import { expect, it } from 'vitest';
import { release } from './release.ts';

it('dispatches dispose on the whole subtree and leaves shared resources alone', () => {
  const geo = new BoxGeometry();
  const mat = new MeshBasicMaterial();
  const root = new Group();
  const a = new Mesh(geo, mat);
  const b = new Mesh(geo, mat);
  a.add(b);
  root.add(a);
  const got: string[] = [];
  for (const [o, name] of [
    [root, 'root'],
    [a, 'a'],
    [b, 'b'],
  ] as const)
    o.addEventListener('dispose', () => got.push(name));
  let shared = 0;
  geo.addEventListener('dispose', () => shared++);
  mat.addEventListener('dispose', () => shared++);
  release(root);
  expect(got).toEqual(['root', 'a', 'b']);
  expect(shared).toBe(0);
});
