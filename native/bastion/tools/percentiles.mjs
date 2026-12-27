// Each run is weighted once. Never smooth individual intervals, discard long frames, or add GPU and CPU times.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2]);
const digits = (n) => Math.round(n * 1000) / 1000;
function readCSV(dir, name) {
  const [header, ...rows] = readFileSync(join(dir, name), 'utf8').trim().split(/\r?\n/);
  const columns = header.split(',');
  return rows.map((line) => {
    const values = line.split(',').map(Number);
    if (values.length !== columns.length || !values.every(Number.isFinite)) throw Error(`Invalid trace in ${name}`);
    return Object.fromEntries(columns.map((key, i) => [key, values[i]]));
  });
}
function p95(a, k) {
  if (!a.length) throw Error(`Empty population ${k}`);
  return digits(a.map((x) => x[k]).sort((x, y) => x - y)[Math.ceil(a.length * 0.95) - 1] / 1000);
}
function average(a, k) {
  return a.reduce((sum, row) => sum + row[k], 0) / a.length;
}
function summarize(run, scenario) {
  const path = join(root, run);
  const frames = readCSV(path, `${scenario}-frames.csv`);
  const steps = readCSV(path, `${scenario}-steps.csv`);
  const received = frames.filter((f) => f.steps > 0);
  const idle = frames.filter((f) => !f.steps);
  const full = p95(received, 'dt_us');
  const quiet = p95(idle, 'dt_us');
  const step = p95(steps, 'step_us');
  const systems = Object.keys(steps[0]).filter((k) => !['tick', 'logic_us', 'step_us'].includes(k));
  const detail = Object.fromEntries(systems.map((k) => [k, p95(steps, k)]));
  const shape = {
    run,
    scenario,
    frames: frames.length,
    ticks: steps.length,
    packets: received.length,
    fps: digits(1e6 / average(frames, 'dt_us')),
    main: p95(frames, 'main_us'),
    mainOnPacket: p95(received, 'main_us'),
    refresh: p95(received, 'refresh_us'),
    withPacket: full,
    other: quiet,
    gap: digits(Math.abs(full - quiet)),
    frame: p95(frames, 'dt_us'),
    logic: p95(steps, 'logic_us'),
    step,
    aiMax: digits(Math.max(...steps.map((s) => s.ai ?? 0)) / 1000),
    packet: detail.packet,
    submit: p95(received, 'sim_packet_us'),
    viewportCPU: digits(average(frames, 'render_cpu_ms')),
    viewportGPU: digits(average(frames, 'render_gpu_ms')),
    army: frames.at(-1).army,
    foes: frames.at(-1).enemies,
  };
  const pass =
    shape.main <= 1 &&
    shape.gap <= 1.5 &&
    shape.aiMax <= 2 &&
    (scenario === 'natural' || step <= (scenario === 'native' ? 6 : 10));
  return { shape: { ...shape, pass }, detail };
}
const output = [];
for (const run of readdirSync(root)
  .filter((s) => /^run\d+$/.test(s))
  .sort()) {
  for (const name of ['native', 'five', 'natural', 'eight']) {
    if (readdirSync(join(root, run)).includes(`${name}-frames.csv`)) output.push(summarize(run, name));
  }
}
if (!output.length) throw Error('No matches');
writeFileSync(join(root, 'percentiles.json'), `${JSON.stringify(output, null, 2)}\n`);
const rows = output.map((r) => r.shape);
const lines = [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).join(','))];
writeFileSync(join(root, 'percentiles.csv'), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
