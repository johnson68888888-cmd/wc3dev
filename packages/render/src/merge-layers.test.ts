// mergeLayers: layered parts fold into one part with a per-vertex layer, the rest pass through.
import { BoxGeometry, MeshBasicMaterial } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { mergeLayers } from './merge-layers.ts';

describe('mergeLayers', () => {
  it('merges the layered parts and tags each vertex with its layer', () => {
    const [wood, stone, glass, all] = [0, 1, 2, 3].map(() => new MeshBasicMaterial());
    const box = new BoxGeometry();
    const n = box.getAttribute('position').count;
    const parts = [
      { geo: box, mat: wood },
      { geo: box, mat: glass },
      { geo: box, mat: stone },
    ];
    const out = mergeLayers(
      parts,
      new Map([
        [wood, 0],
        [stone, 5],
      ]),
      all,
      'layer',
    );
    expect(out.map((p) => p.mat)).toEqual([all, glass]);
    const layer = out[0]?.geo.getAttribute('layer');
    expect(layer?.count).toBe(2 * n);
    expect([layer?.getX(0), layer?.getX(n - 1), layer?.getX(n), layer?.getX(2 * n - 1)]).toEqual([0, 0, 5, 5]);
    expect(out[1]?.geo).toBe(box);
  });

  it('returns the parts unchanged when none is layered', () => {
    const mat = new MeshBasicMaterial();
    const parts = [{ geo: new BoxGeometry(), mat }];
    expect(mergeLayers(parts, new Map(), mat, 'layer')).toEqual(parts);
  });
});
