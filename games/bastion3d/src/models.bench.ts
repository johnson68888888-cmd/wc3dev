// Model build cost at load (open to playable <= 3 s): zombie crowd LODs, hero, guard, boss and building geometry
// built in Node (three geometry only), with a vertex checksum so an optimisation can't change the output.
// Run: npm run bench -- models.bench.
import { BruteRig, bruteMats } from '@wc3dev/brute';
import { machineScale } from '@wc3dev/devtools/bench';
import { Kit } from '@wc3dev/kit';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { MODELS } from './building-recipes.ts';
import { BOSS_DETAIL } from './data/view.ts';
import { GU } from './uniforms.ts';

/** Budget for all models together (median of RUNS), ms, before machineScale. */
const BUDGET_MS = 300;
const RUNS = 5;

interface Built {
  verts: number;
  sum: number;
}
type Build = () => Promise<THREE.BufferGeometry[]>;

/**
 * FNV-1a over every attribute's and the index's raw 32-bit words, then the vertex total: any change in output shows.
 */
function checksum(geos: readonly THREE.BufferGeometry[]): Built {
  let sum = 2166136261;
  let verts = 0;
  for (const g of geos) {
    verts += g.getAttribute('position').count;
    const arrays = [
      ...Object.keys(g.attributes)
        .sort()
        .map((k) => g.getAttribute(k).array),
      g.index?.array,
    ];
    for (const a of arrays) {
      if (!a) continue;
      const w = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2);
      for (let i = 0; i < w.length; i++) sum = Math.imul(sum ^ w[i], 16777619) >>> 0;
    }
  }
  return { verts, sum };
}

let rep = 0;
/** Each run re-evaluates the model module (`?r=`), so its top-level geometry build is timed; deps stay cached. */
const fresh = (file: string): Promise<Record<string, THREE.BufferGeometry & Record<string, never>>> =>
  import(`./${file}?r=${rep}`);

const crowd: Build = async () => {
  const m = (await import(`./crowd-models.ts?r=${rep}`)) as { ZGEO: Record<string, THREE.BufferGeometry>[][] };
  return m.ZGEO.flatMap((vs) => vs.flatMap((v) => Object.values(v)));
};
const figures =
  (file: string, names: readonly string[]): Build =>
  async () => {
    const m = (await fresh(file)) as unknown as Record<string, THREE.BufferGeometry>;
    return names.map((n) => m[n]);
  };
const boss: Build = async () => {
  const rig = new BruteRig(
    { step() {}, breath() {} },
    { mats: bruteMats(GU), uTime: GU.uTime, uRage: GU.uRage, detail: BOSS_DETAIL },
  );
  const out: THREE.BufferGeometry[] = [];
  rig.root.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push(o.geometry);
  });
  return out;
};
const palette = new Proxy({} as Record<string, THREE.Material>, {
  has: () => true,
  get: (cache, k: string) => (cache[k] ??= new THREE.MeshBasicMaterial()),
});
const buildings: Build = async () =>
  Object.values(MODELS).flatMap((recipe) => {
    const k = new Kit(palette);
    recipe(k);
    return k.merged().map((p) => p.geo);
  });

const BUILDS: Record<string, Build> = {
  crowd,
  hero: figures('hero-model.ts', ['heroGeo', 'heroLo']),
  guard: figures('guard-model.ts', ['guardGeo', 'guardLo']),
  blade: figures('blade-model.ts', ['bladeGeo', 'bladeLo']),
  boss,
  buildings,
};
/** Output of the unoptimised build (vertex totals and checksums, incl. heroes' joint blends and builds); an
 * optimisation must keep them. Sums are CI's (Node latest): Node 22's Math gives another crowd sum. */
const EXPECT: Record<string, Built> = {
  crowd: { verts: 53830, sum: 1730701871 },
  hero: { verts: 9904, sum: 2777740596 },
  guard: { verts: 9230, sum: 3686190329 },
  blade: { verts: 10143, sum: 1505105291 },
  boss: { verts: 37622, sum: 2467578898 },
  buildings: { verts: 101617, sum: 397544098 },
};

const median = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1];

test('model geometry build time and output at load', async () => {
  const times: Record<string, number[]> = {};
  const out: Record<string, Built> = {};
  for (rep = 0; rep < RUNS; rep++) {
    for (const [name, build] of Object.entries(BUILDS)) {
      const t0 = performance.now();
      const geos = await build();
      times[name] ??= [];
      times[name].push(performance.now() - t0);
      out[name] = checksum(geos);
    }
  }
  const totals = Object.values(times).map(median);
  const total = totals.reduce((a, b) => a + b, 0);
  const best = Object.values(times).reduce((a, t) => a + Math.min(...t), 0);
  const scale = machineScale();
  for (const [name, t] of Object.entries(times))
    console.log(
      `${name}: median ${median(t).toFixed(0)} ms, min ${Math.min(...t).toFixed(0)} (cold ${t[0].toFixed(0)}), ` +
        `${out[name].verts} vertices, sum ${out[name].sum}`,
    );
  console.log(
    `total median ${total.toFixed(0)} ms, min ${best.toFixed(0)} ms, ` +
      `budget ${(BUDGET_MS * scale).toFixed(0)} ms (machine scale ${scale.toFixed(2)})`,
  );
  expect(out).toEqual(EXPECT);
  expect(total).toBeLessThan(BUDGET_MS * scale);
}, 120_000);
