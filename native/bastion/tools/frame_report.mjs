// Validate complete sets before comparing repeat medians. Durations stay in microseconds until reporting.
const scenes = ['ninth-wide', 'ninth-close', 'twelve', 'camp', 'five', 'machines', 'awakened'];
const timing = ['fps', 'p95ms', 'p99ms', 'main95ms', 'sim95ms'];
const count = 3;

const sum = (list) => list.reduce((a, b) => a + b, 0);
const percentile = (sorted, p) => sorted[Math.ceil(sorted.length * p) - 1];
const sorted = (values) => values.toSorted((a, b) => a - b);
const positive = (n) => Number.isFinite(n) && n > 0;

function requireSample(ok, message) {
  if (!ok) throw Error(message);
}

function measure(row) {
  const { intervalUs, mainUs, simUs, steps, id, first, last, bodies, minimum } = row;
  const name = id + ' pass ' + (row.passIndex + 1) + ' ';
  requireSample(row.issue === '' && row.workload === true, name + (row.issue || 'inactive workload'));
  requireSample(
    positive(minimum) && Number.isInteger(bodies) && bodies >= minimum,
    name + 'expected >= ' + minimum + ' bodies, got ' + bodies,
  );
  requireSample(steps === 44 && last - first === steps, name + 'expected 44 live steps, got ' + first + '..' + last);
  requireSample([intervalUs, mainUs, simUs].every(Array.isArray), name + 'missing sample arrays');
  const frames = intervalUs.length;
  requireSample(frames >= 60, name + 'expected >=60 completed intervals, got ' + frames);
  requireSample(mainUs.length === frames && simUs.length === steps, name + 'missing CPU samples');
  for (const data of [intervalUs, mainUs, simUs]) {
    requireSample(data.every(positive), name + 'invalid time samples');
  }
  const duration = sum(intervalUs);
  requireSample(Math.abs(duration - steps * 50000) < 100000, name + 'expected 2.2 s at 1x, got ' + duration + ' us');
  requireSample([row.draws, row.triangles, row.videoBytes].every(positive), name + 'empty renderer counters');
  const dt = sorted(intervalUs);
  return {
    fps: (frames * 1e6) / duration,
    p95ms: percentile(dt, 0.95) / 1000,
    p99ms: percentile(dt, 0.99) / 1000,
    main95ms: percentile(sorted(mainUs), 0.95) / 1000,
    sim95ms: percentile(sorted(simUs), 0.95) / 1000,
    draws: row.draws / frames,
    triangles: row.triangles / frames,
    videoMiB: row.videoBytes / 1048576,
  };
}

function sameSetup(expected, actual, name) {
  for (const key of Object.keys(expected)) {
    const before = JSON.stringify(expected[key]);
    const after = JSON.stringify(actual[key]);
    requireSample(before === after, name + ' changed ' + key + ', expected ' + before + ', got ' + after);
  }
}

function sceneRuns(runs, id) {
  const rows = runs.filter((row) => row.id === id);
  requireSample(rows.length === count, id + ' expected three passes, got ' + rows.length);
  const { snapshot, camera, first, last, bodies, minimum } = rows[0];
  requireSample(Array.isArray(camera) && camera.length === 3 && camera.every(Number.isFinite), id + ' missing camera');
  requireSample(/^[a-f0-9]{64}$/.test(snapshot), id + ' missing snapshot digest');
  const setup = { snapshot, camera, first, last, bodies, minimum };
  const samples = rows.map((row, i) => {
    const name = id + ' repeat ' + (i + 1);
    requireSample(row.passIndex === i, name + ' expected index ' + i + ', got ' + row.passIndex);
    sameSetup(setup, row, name);
    return measure(row);
  });
  const median = {};
  const noise = {};
  for (const metric of Object.keys(samples[0])) {
    const [low, mid, high] = sorted(samples.map((s) => s[metric]));
    median[metric] = mid;
    noise[metric] = Math.max(mid - low, high - mid);
  }
  return { id, setup, median, noise, samples };
}

export function summarize(data) {
  requireSample(data.headless === false && data.device, 'expected a graphics card, got headless or unknown adapter');
  requireSample(data.failures === 0, 'expected zero QA failures, got ' + data.failures);
  requireSample(Array.isArray(data.runs), 'missing passes');
  const results = scenes.map((id) => sceneRuns(data.runs, id));
  requireSample(data.runs.length === results.length * count, 'unexpected scene entries');
  return results;
}

export function compare(now, base) {
  requireSample(now.device === base.device, 'different adapters ' + base.device + ' / ' + now.device);
  const previous = summarize(base);
  return summarize(now).map((scene, i) => {
    const old = previous[i];
    sameSetup(old.setup, scene.setup, scene.id);
    const slower = [];
    for (const key of timing) {
      const loss = (scene.median[key] - old.median[key]) * (key === 'fps' ? -1 : 1);
      const spread = old.noise[key] + scene.noise[key];
      if (loss > spread) slower.push({ key, percent: (100 * loss) / old.median[key], loss, spread });
    }
    return { ...scene, slower };
  });
}

export const columns = [
  'action',
  'intervalUs',
  'tick',
  'scriptUs',
  'refreshUs',
  'wave',
  'uploadBytes',
  'files',
  'mainFiles',
  'canvas',
  'mesh',
  'surface',
  'draw',
  'specialization',
  'videoBytes',
  'streamBytes',
  'evictions',
  'assetUs',
];

function describe(row, frame) {
  const values = Object.fromEntries(columns.map((k, index) => [k, row[index]]));
  const { canvas, mesh, surface, draw, specialization } = values;
  return {
    frame,
    tick: values.tick,
    event: values.action,
    ms: values.intervalUs / 1000,
    scriptMs: values.scriptUs / 1000,
    refreshMs: values.refreshUs / 1000,
    assetMs: values.assetUs / 1000,
    uploadMB: values.uploadBytes / 1e6,
    files: values.files,
    mainFiles: values.mainFiles,
    pipelines: { canvas, mesh, surface, draw, specialization },
    videoMiB: values.videoBytes / 1048576,
    evictions: values.evictions,
  };
}

function validateFrame(row, frame, streamBudget) {
  const counters = row.length === columns.length && row.slice(1).every((v) => Number.isSafeInteger(v) && v >= 0);
  const r = describe(row, frame);
  requireSample(r.event && positive(r.ms) && counters && r.files >= r.mainFiles, 'invalid first frame ' + frame);
  requireSample(row[columns.indexOf('streamBytes')] <= streamBudget, 'stream budget exceeded at frame ' + frame);
  return r;
}

export function firstFrames(data) {
  requireSample(data.headless === false && data.device, 'expected a graphics card, got headless or unknown adapter');
  requireSample(data.failures === 0 && data.runs?.length === 1, 'expected one successful tour');
  return firstDiagnostics(data.runs[0]);
}

export function firstDiagnostics({ id, frames, columns: labels, streamBudget }) {
  requireSample(id === 'first' && Array.isArray(frames), 'missing first frames');
  requireSample(JSON.stringify(columns) === JSON.stringify(labels) && positive(streamBudget), 'missing first counters');
  const seen = new Set();
  const spikes = [];
  for (const [frame, row] of frames.entries()) {
    const r = validateFrame(row, frame, streamBudget);
    seen.add(r.event.split(':')[0]);
    if (row[columns.indexOf('wave')] > 0) seen.add('arrival');
    if (r.scriptMs > 0) seen.add('script');
    if (r.refreshMs > 0) seen.add('refresh');
    if (r.ms > 20) spikes.push(r);
  }
  const kinds = [
    'script',
    'refresh',
    'page',
    'arrival',
    'skill',
    'effects',
    'boss',
    'unit',
    'building',
    'sound',
    'pan',
    'deaths',
    'save',
  ];
  for (const kind of kinds) requireSample(seen.has(kind), 'missing first ' + kind);
  return spikes;
}

export function logProblems(log, warn = console.warn, first = false) {
  const expected = first ? 1 : scenes.length * count;
  const problems = [];
  let finished = false;
  for (const line of log.split(/\r?\n/)) {
    if (line.startsWith('FRAMES failures=0 samples=' + expected + ' ')) finished = true;
    if (!/^(SCRIPT ERROR|SHADER ERROR|FAIL |ERROR:)/.test(line)) continue;
    const shutdown = /^ERROR: \d+ (RID allocations .* were leaked|resources still in use) at exit/.test(line);
    if (finished && shutdown) warn('Godot shutdown', line);
    else problems.push(line);
  }
  if (!finished) problems.push('Missing completion of all ' + expected + ' passes');
  return problems;
}
