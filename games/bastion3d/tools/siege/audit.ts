// Pause on a real battle. Compare the data that is actually drawn, including the shadow pass and health bars.
// Atomics change row order, so match the two multisets in local spatial buckets instead of comparing row indices.
import type { Page } from '@playwright/test';
import type { InstancedBufferGeometry, Mesh, Object3D } from 'three/webgpu';

import { terrainCheck } from './terrain.ts';

type Row = { kind: string; values: number[] };
async function capture({ mode }: { mode: 'gpu' | 'cpu' }) {
  const d = window.__dbg;
  d.culling.configure(mode);
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const end = performance.now() + 5000;
  while (mode === 'gpu' && !d.culling.info().ready && performance.now() < end) await frame();
  await frame();
  await frame();
  if ((mode === 'gpu') !== d.culling.info().active) throw Error(`Missing culling path ${mode}`);
  const parts = ['aXf', 'aAnim', 'aTint', 'aBlend'];
  const draw = (indices: number, shadow: boolean) => String(indices) + (shadow ? 's' : '');
  const kindOf = (g: InstancedBufferGeometry, shadow: boolean) => {
    if (g.attributes.aBar) return 'bars';
    if (g.attributes.aBlob) return 'discs';
    return (g.attributes.aXf?.count ?? 0) >= d.Z.x.length ? draw(g.index?.count ?? 0, shadow) : '';
  };
  function append(g: InstancedBufferGeometry, kind: string, rows: Row[]) {
    const names = kind === 'bars' ? ['aBar', 'aFill'] : kind === 'discs' ? ['aBlob'] : parts;
    for (let i = 0; i < g.instanceCount; i++) {
      const values: number[] = [];
      for (const name of names) {
        const a = g.getAttribute(name);
        for (let j = 0; j < a.itemSize; j++) values.push(a.getComponent(i, j));
      }
      rows.push({ kind, values });
    }
  }
  function direct(rows: Row[]) {
    d.scene.traverseVisible((o: Object3D) => {
      const g = (o as Mesh<InstancedBufferGeometry>).geometry;
      if (!g || g.indirect) return;
      const kind = kindOf(g, !(o.layers.mask & 1));
      if (!kind) return;
      append(g, kind, rows);
    });
  }
  const test: Row[] = [];
  direct(test);
  const outputs = await d.culling.inspect();
  for (const b of outputs) {
    const kind = b.name.includes('/') ? draw(b.indices, b.name.endsWith('/shadow')) : b.name;
    for (let r = 0; r < b.instances; r++) {
      const i = r * b.stride;
      test.push({ kind, values: Array.from(b.rows.subarray(i, i + b.stride)) });
    }
  }
  const counts = outputs.map((b) => ({ name: b.name, n: b.instances }));
  return { rows: test, counts, step: d.G.step, cam: d.camera.matrixWorld.elements.slice() };
}

type Capture = Awaited<ReturnType<typeof capture>>;
function compare({ distance, ref, actual }: { distance: number; ref: Capture; actual: Capture }) {
  const reference = ref.rows;
  const test = actual.rows;
  const buckets = new Map<string, number[][]>();
  function cell(r: Row, x = 0, z = 0): string {
    return `${r.kind}/${Math.floor(r.values[0]) + x}/${Math.floor(r.values[2]) + z}`;
  }
  for (const r of reference) {
    const key = cell(r);
    const a = buckets.get(key) ?? [];
    a.push(r.values);
    buckets.set(key, a);
  }
  let worst = 0;
  function take(r: Row, x = 0, z = 0): boolean {
    const a = buckets.get(cell(r, x, z));
    if (!a) return false;
    for (let j = 0; j < a.length; j++) {
      let err = 0;
      const row = a[j];
      for (let k = 0; k < row.length; k++) err = Math.max(err, Math.abs(row[k] - r.values[k]));
      if (!(err <= 0.0001)) continue;
      worst = Math.max(err, worst);
      a.splice(j, 1);
      return true;
    }
    return false;
  }
  function seen(r: Row) {
    if (take(r)) return true;
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (take(r, x, z)) return true;
    return false;
  }
  const differences = test.filter((r) => !seen(r));
  const missing = reference.length - test.length + differences.length;
  if (missing || differences.length) {
    const first = differences[0];
    throw Error(
      JSON.stringify({
        distance,
        missing,
        extra: differences.length,
        first,
        steps: [ref.step, actual.step],
        drift: ref.cam.map((v, i) => v - actual.cam[i]),
        extraRows: differences.slice(1, 4),
        missingRows: Array.from(buckets.values()).flat().slice(0, 3),
        old: first && buckets.get(cell(first))?.[0],
      }),
    );
  }
  return { distance, candidates: window.__dbg.culling.info().candidates, matched: reference.length, worst };
}

async function verify(page: Page, distance: number) {
  await page.evaluate((distance) => {
    const d = window.__dbg;
    d.CAM.steady = true;
    d.CAM.dist = d.CAM.tdist = distance;
    d.CAM.yaw = d.CAM.tyaw = distance === 180 ? 0 : 0.052 * distance;
    const i = Math.max(0, d.Z.n - 64);
    d.camFocus(distance >= 120 ? d.G.campX : d.Z.x[i], distance >= 120 ? d.G.campZ + 19 : d.Z.z[i]);
  }, distance);
  const ref = await page.evaluateHandle(capture, { mode: 'cpu' } as const);
  const actual = await page.evaluateHandle(capture, { mode: 'gpu' } as const);
  const result = await page.evaluate(compare, { distance, ref, actual });
  const outputs = await actual.evaluate((x) => x.counts);
  await Promise.all([ref.dispose(), actual.dispose()]);
  const visible = outputs.reduce((n, b) => n + (b.name.includes('/') && !b.name.endsWith('shadow') ? b.n : 0), 0);
  const shadows = outputs.reduce((n, b) => n + (b.name.endsWith('shadow') ? b.n : 0), 0);
  const bars = outputs.find((b) => b.name === 'bars')?.n;
  return { ...result, visible, shadows, bars, ...(await page.evaluate(terrainCheck)) };
}

/** The browser process discards the vertex data; only totals and maximum absolute error leave the page. */
type Audit = Awaited<ReturnType<typeof verify>>[];
export async function auditCulling(page: Page): Promise<Audit> {
  // Let the outstanding logical step finish before measuring the same frame twice.
  await page.waitForTimeout(650);
  const checks: Audit = [];
  for (const distance of [180, 148, 96, 52, 26]) checks.push(await verify(page, distance));
  console.table(checks);
  return checks;
}
