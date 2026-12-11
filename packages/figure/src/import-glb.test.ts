// Vitest: GLB bytes bake into one indexed geometry with a weapon mask from names; sloppy LOD keeps attributes.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { loadHumanoidGlb, simplifyFigure } from './index.ts';

/** A minimal GLB: one positions-only, indexed mesh per named node. */
function glb(meshes: { name: string; geo: THREE.BufferGeometry }[]): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  const views: object[] = [];
  const accessors: object[] = [];
  let off = 0;
  const add = (a: Float32Array | Uint32Array, extra: object): number => {
    chunks.push(new Uint8Array(a.buffer.slice(0)));
    views.push({ buffer: 0, byteOffset: off, byteLength: a.byteLength });
    off += a.byteLength;
    accessors.push({ bufferView: views.length - 1, ...extra });
    return accessors.length - 1;
  };
  const gm = meshes.map(({ geo }) => {
    geo.computeBoundingBox();
    const b = geo.boundingBox as THREE.Box3;
    const p = Float32Array.from(geo.getAttribute('position').array);
    const i = Uint32Array.from(geo.index?.array ?? []);
    const POSITION = add(p, {
      componentType: 5126,
      count: p.length / 3,
      type: 'VEC3',
      min: b.min.toArray(),
      max: b.max.toArray(),
    });
    const indices = add(i, { componentType: 5125, count: i.length, type: 'SCALAR' });
    return { primitives: [{ attributes: { POSITION }, indices }] };
  });
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: meshes.map((_, k) => k) }],
    nodes: meshes.map((m, k) => ({ name: m.name, mesh: k })),
    meshes: gm,
    buffers: [{ byteLength: off }],
    bufferViews: views,
    accessors,
  };
  const pad = (n: number): number => (n + 3) & ~3;
  const js = new TextEncoder().encode(JSON.stringify(json).padEnd(pad(JSON.stringify(json).length)));
  const out = new Uint8Array(12 + 8 + js.length + 8 + pad(off));
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, out.length, true);
  dv.setUint32(12, js.length, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(js, 20);
  dv.setUint32(20 + js.length, pad(off), true);
  dv.setUint32(24 + js.length, 0x004e4942, true);
  let at = 28 + js.length;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out.buffer;
}

describe('loadHumanoidGlb', () => {
  it('merges every mesh, keeps indices and marks the sword', async () => {
    const body = new THREE.CapsuleGeometry(0.3, 1.2, 4, 12);
    const sword = new THREE.BoxGeometry(0.05, 1, 0.1);
    const r = await loadHumanoidGlb(
      glb([
        { name: 'Body', geo: body },
        { name: 'Runic_Sword', geo: sword },
      ]),
    );
    const nb = body.getAttribute('position').count;
    const ns = sword.getAttribute('position').count;
    expect(r.geo.getAttribute('position').count).toBe(nb + ns);
    expect(r.geo.index?.count).toBe((body.index?.count ?? 0) + (sword.index?.count ?? 0));
    expect(r.geo.hasAttribute('uv')).toBe(true);
    expect(Array.from(r.weapon ?? []).filter((v) => v === 1)).toHaveLength(ns);
    expect(r.weapon?.[0]).toBe(0);
  });
});

describe('simplifyFigure', () => {
  it('cuts triangles and keeps every attribute, with only used vertices', async () => {
    const g = new THREE.SphereGeometry(1, 64, 48);
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
    const lo = await simplifyFigure(g, 0.25);
    expect(lo.index?.count ?? 0).toBeLessThan((g.index?.count ?? 0) * 0.35);
    expect(lo.hasAttribute('aPart')).toBe(true);
    expect(lo.getAttribute('position').count).toBeLessThan(g.getAttribute('position').count * 0.5);
  });
});
