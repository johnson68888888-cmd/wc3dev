// Exercise the comparison and lock using synthetic traces and a private lock file. No renderer is needed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { compare, firstFrames, logProblems, summarize } from './frame_report.mjs';
import { options } from './frames.mjs';
import { withGpuLock } from './gpu_session.mjs';

test('baseline replacement is explicit and mutually exclusive with comparison', () => {
  assert.deepEqual(options([]), {});
  assert.deepEqual(options(['--save']), { save: true });
  assert.throws(() => options(['--against']), /Usage/);
  assert.throws(() => options(['--save', '--against', 'baseline.json']), /Usage/);
});

function trace() {
  const runs = [];
  for (const id of ['ninth-wide', 'ninth-close', 'twelve', 'camp', 'five', 'machines', 'awakened']) {
    for (let passIndex = 0; passIndex < 3; passIndex++) {
      runs.push({
        id,
        passIndex,
        first: 6,
        last: 50,
        steps: 44,
        minimum: 4,
        bodies: 5,
        issue: '',
        workload: true,
        camera: [0, 8, 19],
        snapshot: 'a'.repeat(64),
        draws: 8000,
        triangles: 100000,
        videoBytes: 1048576,
        intervalUs: [...Array(98).fill(21000), 60000, 82000],
        mainUs: Array(100).fill(1000),
        simUs: Array(44).fill(500),
      });
    }
  }
  return { headless: false, device: 'test', failures: 0, runs };
}

test('first keeps every spike including the opening frame, names it and rejects an incomplete tour', () => {
  assert.deepEqual(options(['first']), { first: true });
  assert.throws(() => options(['first', '--save']), /Usage/);
  const kinds = ['page', 'wave', 'skill', 'effects', 'boss', 'unit', 'building', 'sound', 'pan', 'deaths', 'save'];
  const frames = kinds.map((key, i) => [key + ':test', i < 2 ? 20001 : 20000, i, 0, 0, i, i * 2]);
  const data = { ...trace(), runs: [{ id: 'first', frames }] };
  assert.deepEqual(firstFrames(data), [
    { frame: 0, tick: 0, event: 'page:test', ms: 20.001, compiles: 0 },
    { frame: 1, tick: 1, event: 'wave:test', ms: 20.001, compiles: 2 },
  ]);
  assert.throws(() => firstFrames({ ...data, headless: true }), /headless/);
  frames.pop();
  assert.throws(() => firstFrames(data), /missing first save/);
  assert.deepEqual(logProblems('FRAMES failures=0 samples=1 device=test', assert.fail, true), []);
});

test('elapsed-time FPS, nearest ranks, mean counters and peak memory', () => {
  const [row] = summarize(trace());
  assert.deepEqual(row.median, {
    fps: 1e8 / 2200000,
    p95ms: 21,
    p99ms: 60,
    main95ms: 1,
    sim95ms: 0.5,
    draws: 80,
    triangles: 1000,
    videoMiB: 1,
  });
});

test('a single spike and a change within combined noise do not count as regressions', () => {
  const base = trace();
  const now = trace();
  base.runs[0].mainUs.fill(750);
  now.runs[0].simUs.fill(10000);
  for (const [i, value] of [1250, 1500, 1750].entries()) now.runs[i].mainUs.fill(value);
  assert.deepEqual(compare(now, base)[0].slower, []);
  for (const row of now.runs.slice(0, 3)) {
    row.mainUs.fill(2000);
    row.intervalUs[98] += 20000;
  }
  const [first, ...others] = compare(now, base);
  assert.deepEqual(
    first.slower.map((m) => m.key),
    ['fps', 'p99ms', 'main95ms'],
  );
  assert.ok(others.every((r) => !r.slower.length));
});

test('incomplete, inactive or headless runs cannot produce a verdict', () => {
  for (const patch of [
    { issue: 'paused' },
    { issue: 'ended' },
    { workload: false },
    { bodies: 2 },
    { steps: 0 },
    { draws: 0 },
    { simUs: null },
    { simUs: [] },
    { mainUs: [] },
    { intervalUs: [1] },
    { intervalUs: Array(100).fill(30000) },
    { passIndex: 1 },
  ]) {
    const bad = trace();
    Object.assign(bad.runs[0], patch);
    assert.throws(() => summarize(bad), /ninth-wide/);
  }
  const data = trace();
  assert.throws(() => summarize({ ...data, headless: true }), /headless/);
  assert.throws(() => summarize({ ...data, failures: 1 }), /failures/);
  data.runs.pop();
  assert.throws(() => summarize(data), /three passes/);
});

test('setup must match on each repeat and across runs', () => {
  const base = trace();
  assert.throws(() => compare({ ...base, device: 'other' }, base), /adapters/);
  for (const patch of [{ camera: [1, 8, 19] }, { snapshot: 'b'.repeat(64) }, { first: 7, last: 51 }, { bodies: 4 }]) {
    const now = trace();
    Object.assign(now.runs[0], patch);
    assert.throws(() => compare(now, base), /repeat 2 changed/);
    for (const row of now.runs) Object.assign(row, patch);
    assert.throws(() => compare(now, base), /changed/);
  }
});

test('only known leaks after all passes are shutdown warnings', () => {
  const end = 'FRAMES failures=0 samples=21 device=test';
  const leak = 'ERROR: 1 resources still in use at exit';
  const crash = 'SCRIPT ERROR: missing method';
  const warnings = [];
  const log = [leak, end, leak, crash].join('\r\n');
  assert.deepEqual(
    logProblems(log, (...args) => warnings.push(args)),
    [leak, crash],
  );
  assert.equal(warnings.length, 1);
  assert.ok(logProblems('').length > 0);
});

test('wait for a busy lock, preserve foreign owners and clean up on errors', async (t) => {
  const previous = process.env.GPU_BENCH_LOCK;
  const root = path.resolve('shots');
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(root, 'frame-check-'));
  const file = path.join(dir, 'private.lock');
  process.env.GPU_BENCH_LOCK = file;
  t.after(() => {
    if (previous === undefined) delete process.env.GPU_BENCH_LOCK;
    else process.env.GPU_BENCH_LOCK = previous;
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(dir);
  });
  fs.writeFileSync(file, 'busy');
  await assert.rejects(withGpuLock(assert.fail, 0), /Timeout waiting/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'busy');
  setTimeout(() => fs.unlinkSync(file), 30);
  await withGpuLock(() => assert.match(fs.readFileSync(file, 'utf8'), /Godot QA/), 3000);
  assert.equal(fs.existsSync(file), false);
  await assert.rejects(
    withGpuLock(() => {
      throw Error('child failed');
    }),
    /child failed/,
  );
  assert.equal(fs.existsSync(file), false);
  await assert.rejects(
    withGpuLock(() => fs.writeFileSync(file, 'other')),
    /Lost GPU lock/,
  );
  assert.equal(fs.readFileSync(file, 'utf8'), 'other');
});
