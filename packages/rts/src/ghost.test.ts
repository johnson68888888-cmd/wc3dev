// Vitest: placement ghost footprint cells, cached model overlays, ok / bad overlay and instanced rows.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PlacementGhost } from './index.ts';

const house = (): THREE.Object3D => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ transparent: true })));
  return g;
};
const cellsOf = (scene: THREE.Scene): THREE.InstancedMesh => scene.children[0] as THREE.InstancedMesh;

describe('PlacementGhost', () => {
  it('draws one cell per call up to maxCells', () => {
    const scene = new THREE.Scene();
    const ghost = new PlacementGhost(scene, { maxCells: 3 });
    ghost.begin();
    for (let i = 0; i < 5; i++) ghost.cell(i, 0, 1, i % 2 === 0);
    ghost.end();
    expect(cellsOf(scene).count).toBe(3);
    ghost.hide();
    expect(cellsOf(scene).count).toBe(0);
  });

  it('builds a model once, overlays its opaque meshes and swaps the overlay for bad spots', () => {
    const scene = new THREE.Scene();
    const ghost = new PlacementGhost(scene);
    let made = 0;
    const make = (): THREE.Object3D => {
      made++;
      return house();
    };
    ghost.begin();
    const g = ghost.model('house', make, 2, 3, true);
    const overlay = g.children.filter((c) => c.renderOrder === 6) as THREE.InstancedMesh[];
    expect(overlay).toHaveLength(1);
    const glow = (): number[] => Array.from(overlay[0]?.instanceColor?.array ?? []);
    const ok = glow();
    ghost.model('house', make, 4, 5, false, 1);
    expect(made).toBe(1);
    expect(g.position.toArray()).toEqual([4, 0, 5]);
    expect(glow()).not.toEqual(ok);
    ghost.begin();
    expect(g.visible).toBe(false);
  });

  it('counts instanced copies per frame', () => {
    const scene = new THREE.Scene();
    const ghost = new PlacementGhost(scene);
    const geo = new THREE.BoxGeometry();
    const mat = new THREE.MeshBasicMaterial();
    ghost.begin();
    for (let i = 0; i < 4; i++) ghost.inst('wall', geo, mat, i, 0, true);
    ghost.end();
    const rows = scene.children.filter((c) => c instanceof THREE.InstancedMesh && c.geometry === geo);
    expect(rows.map((r) => (r as THREE.InstancedMesh).count)).toEqual([4, 4]);
  });
});

describe('PlacementGhost colours', () => {
  it('setColors changes the colour written for ok / bad cells and the overlay uniforms', () => {
    const scene = new THREE.Scene();
    const ghost = new PlacementGhost(scene, { ok: [0, 1, 0], bad: [1, 0, 0] });
    const cells = cellsOf(scene);
    const draw = (): number[] => {
      ghost.begin();
      ghost.cell(0, 0, 1, true);
      ghost.cell(1, 0, 1, false);
      ghost.end();
      return [...(cells.instanceColor?.array.slice(0, 6) ?? [])];
    };
    expect(draw()).toEqual([0, 1, 0, 1, 0, 0]);
    ghost.setColors([0, 0, 1], [1, 1, 0]);
    expect(draw()).toEqual([0, 0, 1, 1, 1, 0]);
    const g = ghost.model('house', house, 0, 0, true);
    const overlay = g.children.find((c) => c.renderOrder === 6) as THREE.Mesh;
    ghost.setColors([0.5, 0.5, 0.5], [0.25, 0.25, 0.25]);
    expect((overlay.material as THREE.MeshBasicNodeMaterial).colorNode).toBeDefined();
    expect(draw()).toEqual([0.5, 0.5, 0.5, 0.25, 0.25, 0.25]);
  });
});
