// Count projected active enemies and colour-pass instance positions. Never count shadows or unrelated guards.
import type { Page } from '@playwright/test';
import type { InstancedBufferGeometry, Mesh, Object3D } from 'three/webgpu';

type Screen = {
  sources: number;
  indirect: number;
  field: number;
  visible: number;
  bars: number;
  submitted: number;
  active: number;
  inFrame: number;
};

async function projected({ enemies, active }: { enemies: number; active: number }): Promise<Screen> {
  const d = window.__dbg;
  const { Z } = d;
  const v = d.camera.position.clone();
  const coords = new Map<number, number>();
  const key = (x: number, z: number) => Math.round(1e3 * x) * 1e6 + Math.round(1e3 * z);
  const result = {
    sources: d.culling.info().candidates,
    indirect: 0,
    field: 0,
    visible: 0,
    bars: 0,
    submitted: 0,
    active: 0,
    inFrame: 0,
  };
  const safe = new Set<number>();

  for (let i = Z.n - enemies; i < Z.n; i++) {
    if (Z.state[i] !== active) continue;
    result.active++;
    v.set(Z.x[i], 1, Z.z[i]).project(d.camera);
    if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || Math.abs(v.z) >= 1) continue;
    result.inFrame++;
    const k = key(Z.x[i], Z.z[i]);
    coords.set(k, (coords.get(k) ?? 0) + 1);
    if (Math.abs(v.x) > 0.95 || v.y < -0.37 || v.y > 0.7) continue;
    result.field++;
    safe.add(k);
  }
  function take(k: number): void {
    const left = coords.get(k);
    if (!left) return;
    result.submitted++;
    result.visible += Number(safe.has(k));
    coords.set(k, left - 1);
  }
  function count(o: Object3D): void {
    if (!(o.layers.mask & 1)) return;
    const g = (o as Mesh<InstancedBufferGeometry>).geometry;
    if (!g || g.indirect) return;
    const xf = g.attributes.aXf;
    if (g.attributes.aBar) result.bars += g.instanceCount;
    if (!xf || xf.count < Z.x.length) return;
    for (let i = 0; i < g.instanceCount; i++) take(key(xf.getX(i), xf.getZ(i)));
  }
  d.scene.traverseVisible(count);
  function inspect(b: Awaited<ReturnType<typeof d.culling.inspect>>[number]) {
    if (b.name === 'bars') result.bars += b.instances;
    if (b.name === 'discs' || b.name === 'bars' || b.name.endsWith('/shadow')) return;
    result.indirect += b.instances;
    for (let i = 0; i < b.instances; i++) take(key(b.rows[i * b.stride], b.rows[i * b.stride + 2]));
  }
  for (const b of await d.culling.inspect()) inspect(b);
  return result;
}

export function countBattle(page: Page, enemies: number, active: number): Promise<Screen> {
  return page.evaluate(projected, { enemies, active });
}
