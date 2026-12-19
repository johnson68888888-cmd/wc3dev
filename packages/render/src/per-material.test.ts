// perMaterial: one node reads each drawn material's own value; shareGraph: materials of a kind share their shader key.
import { texture, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { perMaterial, shareGraph } from './per-material.ts';

const glow = (m: THREE.Material): number => m.userData.glow as number;
const make = (value: number): THREE.MeshStandardNodeMaterial => {
  const m = new THREE.MeshStandardNodeMaterial();
  m.userData = { glow: value };
  return m;
};
/** What a draw of `material` does to `node`; `pass` is the material three draws with (its own one for shadows). */
const draw = (node: THREE.Node, material: THREE.Material, pass = material): void => {
  const frame = { object: new THREE.Mesh(undefined, material), material: pass };
  node.update(frame as unknown as THREE.NodeFrame);
};

describe('perMaterial', () => {
  it('reads the value of the material being drawn, also in the shadow pass and after clone()', () => {
    const node = perMaterial(uniform(0), glow);
    draw(node, make(2));
    expect(node.value).toBe(2);
    draw(node, make(5), new THREE.NodeMaterial());
    expect(node.value).toBe(5);
    draw(node, make(7).clone());
    expect(node.value).toBe(7);
  });

  it('keeps equal textures in separate bindings', () => {
    const tex = new THREE.Texture();
    expect(perMaterial(texture(tex), () => tex).mergeable).toBe(false);
  });
});

describe('shareGraph', () => {
  it('gives materials with their own values one shader key', () => {
    const from = make(0);
    from.emissiveNode = perMaterial(uniform(0), glow);
    const [a, b] = [make(1), make(2)];
    shareGraph(from, a);
    shareGraph(from, b);
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const own = make(1);
    own.emissiveNode = perMaterial(uniform(0), glow);
    expect(own.customProgramCacheKey()).not.toBe(a.customProgramCacheKey());
  });
});
