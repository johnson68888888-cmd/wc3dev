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

export function firstFrames(data) {
  requireSample(data.headless === false && data.device, 'expected a graphics card, got headless or unknown adapter');
  requireSample(data.failures === 0 && data.runs?.length === 1, 'expected one successful tour');
  const [{ id, frames }] = data.runs;
  requireSample(id === 'first' && Array.isArray(frames), 'missing first frames');
  const seen = new Set();
  let last = 0;
  const spikes = [];
  for (const [frame, [event, us, tick, , , wave, total]] of frames.entries()) {
    requireSample(event && positive(us) && total >= last, 'invalid first frame ' + frame);
    seen.add(event.split(':')[0]);
    if (wave > 0) seen.add('arrival');
    if (us > 20000) spikes.push({ frame, tick, event, ms: us / 1000, compiles: total - last });
    last = total;
  }
  const kinds = ['page', 'arrival', 'skill', 'effects', 'boss', 'unit', 'building', 'sound', 'pan', 'deaths', 'save'];
  for (const kind of kinds) requireSample(seen.has(kind), 'missing first ' + kind);
  return spikes;
}

export function logProblems(log, warn = console.warn, first = false) {
  const expected = first ? 1 : scenes.length * count;
  const problems = [];
  let finished = false;
  for (const line of log.split(/\r?\n/)) {
    if (line.startsWith('FRAMES failures=0 samples=' + expected + ' ')) finished = true;
    if (!/^(SCRIPT ERROR|FAIL |ERROR:)/.test(line)) continue;
    const shutdown = /^ERROR: \d+ (RID allocations .* were leaked|resources still in use) at exit/.test(line);
    if (finished && shutdown) warn('Godot shutdown', line);
    else problems.push(line);
  }
  if (!finished) problems.push('Missing completion of all ' + expected + ' passes');
  return problems;
}
