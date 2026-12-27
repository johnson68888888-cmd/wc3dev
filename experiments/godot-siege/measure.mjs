// Validate live combat traces and report medians of per-run values. No pooling of individual frames.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const root = 'shots/duel/';
const read = (name) => JSON.parse(readFileSync(`${root + name}.json`));
const meta = read('data/scenario');
const [stock = 'stock-c', control = 'web-a', native = 'live-c'] = process.argv.slice(2);
const web = read(stock);
const test = read(control);
const godot = read(native);
const sim = read(`${native}-sim`);
const check = read('verify');
function quantile(values, p) {
  const a = values.toSorted((x, y) => x - y);
  return a[Math.ceil(a.length * p) - 1];
}
const median = (a) => quantile(a, 0.5);
const csv = ['source,variant,run,wall_ms,interval_ms,combat_step'];
const fps = (dt) => (dt.length * 1000) / dt.reduce((a, b) => a + b, 0);
const runs = {};
function record(group, src, t, load) {
  const high = t.rows.filter((r) => r[2] >= 36 && r[2] <= 68).map((r) => r[1]);
  const all = t.rows.map((r) => r[1]);
  runs[group] ??= [];
  const series = runs[group];
  for (const row of t.rows) csv.push([src, group, series.length + 1, ...row].join(','));
  const n = all.length;
  assert.ok(n > 120 && high.length > 20);
  const result = {
    fps: fps(all),
    peakFps: fps(high),
    ms: 1000 / fps(all),
    p95: quantile(all, 0.95),
    p99: quantile(all, 0.99),
    peakP95: quantile(high, 0.95),
    over60: (100 * all.filter((v) => v > 1000 / 60).length) / n,
    over30: (100 * all.filter((v) => v > 1000 / 30).length) / n,
    duration: t.rows.at(-1)[0] / 1000,
    frames: n,
    cpuMax: Math.max(...load),
  };
  assert.ok(result.cpuMax < 80, 'Potential background work');
  series.push(result);
}
for (const file of [web, test]) {
  assert.equal(file.errors.length, 0);
  assert.equal(file.initial.hash, meta.hash);
  assert.equal(file.initial.s, 4000);
  assert.equal(file.initial.visible, 10000);
  assert.deepEqual(file.initial.framebuffer, [1920, 1080]);
  assert.ok(file.initial.culling.active);
  for (const t of file.trials) {
    assert.equal(t.end.ordinary, 10000);
    assert.equal(t.worker.phase, 'running');
    assert.equal(t.worker.errors, 0);
    assert.ok(t.phases.every((p) => p.s === 4000 && p.z >= 10000));
    assert.deepEqual(t.end.position, file.initial.position);
    assert.equal(t.actualHash, check.browser[t.end.steps - meta.step]);
    assert.equal(t.rows.at(-1)[2], 120);
    if (file === test) {
      assert.equal(t.expectedTriggers, t.fx);
      assert.deepEqual(
        t.phases[0].actors,
        meta.casts.map((c) => c.clip),
      );
      const observed = new Set(t.phases.flatMap((p) => p.marks));
      for (const name of ['uproot', 'sunder', 'vigil', 'jaws', 'slug', 'echo']) assert.ok(observed.has(name), name);
    }
    const name = file === web ? 'current' : t.fx ? 'instrumented' : 'webOff';
    record(name, file === web ? stock : control, t, t.load);
  }
}
assert.equal(godot.size, '(1920, 1080)');
assert.equal(godot.renderer, 'forward_plus');
for (const [i, t] of godot.trials.entries()) {
  assert.equal(sim[i].end.hash, meta.six.hash);
  assert.equal(t.updates.length, 120);
  assert.ok(t.updates.every(([step, z, s], j) => step === j + 1 && z === 10000 && s === 4000));
  assert.equal(t.rows.at(-1)[2], 120);
  record(['nativeOff', 'base', 'enhanced'][t.fx], native, t, sim[i].load);
}
const metrics = {};
for (const [name, series] of Object.entries(runs)) {
  assert.ok(series.length >= 3);
  const stats = {};
  for (const field of Object.keys(series[0])) stats[field] = median(series.map((row) => row[field]));
  metrics[name] = stats;
  console.log(
    name,
    series.map((v) => v.fps.toFixed(1)),
    series.map((v) => v.cpuMax),
  );
}
console.table(
  Object.fromEntries(
    Object.entries(metrics).map(([k, v]) => [
      k,
      Object.fromEntries(Object.entries(v).map(([j, x]) => [j, x.toFixed(2)])),
    ]),
  ),
);
writeFileSync(`${root}timing.csv`, `${csv.join('\n')}\n`);
writeFileSync(`${root}metrics.json`, JSON.stringify({ runs, metrics, check, stock, control, native }, null, 2));
