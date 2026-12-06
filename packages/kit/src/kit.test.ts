// Vitest: kit material resolution, per-material merging and part geometry.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Kit, stakeGeo } from './index.ts';

const wood = new THREE.MeshBasicMaterial();
const rock = new THREE.MeshBasicMaterial();

describe('Kit', () => {
  it('merges parts into one geometry per material', () => {
    const k = new Kit({ wood, rock });
    k.box('wood', 1, 1, 1, [0, 0, 0]).box('wood', 1, 1, 1, [2, 0, 0]).cyl(rock, 0.2, 0.2, 1, [0, 1, 0]);
    const parts = k.merged();
    expect(parts.map((p) => p.mat)).toEqual([wood, rock]);
    expect(k.build().children).toHaveLength(2);
  });

  it('throws on a palette key it does not have', () => {
    expect(() => new Kit({ wood }).box('stone', 1, 1, 1, [0, 0, 0])).toThrow('Kit: no material stone');
  });

  it('falls back when an optional palette key is missing', () => {
    expect(new Kit({ wood }).or('metal', 'wood')).toBe('wood');
    expect(new Kit({ wood, metal: rock }).or('metal', 'wood')).toBe('metal');
  });

  it('builds structures from the palette defaults', () => {
    const plaster = new THREE.MeshBasicMaterial();
    const roof = new THREE.MeshBasicMaterial();
    const k = new Kit({ wood, rock, plaster, roof });
    k.foundation({ w: 3, d: 3 }).walls({ w: 2.6, d: 2.2, h: 1.8, y: 0.4 }).gable({ w: 2.6, d: 2.2, h: 1.4, y: 2.2 });
    expect(new Set(k.merged().map((p) => p.mat))).toEqual(new Set([rock, plaster, wood, roof]));
  });
});

describe('stakeGeo', () => {
  it('stands on y = 0 and ends in a tip', () => {
    const g = stakeGeo(1.6, 0.12, 0, 0.35);
    g.computeBoundingBox();
    expect(g.boundingBox?.min.y).toBeCloseTo(0);
    expect(g.boundingBox?.max.y).toBeCloseTo(1.95);
  });
});
